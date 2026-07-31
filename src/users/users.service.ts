import { Injectable } from '@nestjs/common';
import { CreateUserDto } from '@/users/dto/create-user.dto';
import { UpdateProfileDto, UpdateUserAvatarOrBGDto, UpdateUserDto } from '@/users/dto/update-user.dto';
import { PrismaService } from '@/prisma/prisma.service';
import { RoleService } from '@/role/role.service';
import { ConfigService } from '@nestjs/config';
import { ensurePasswordHash } from '@/lib/bcrypt/bcrypt';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client';
import { FilesService } from '@/files/files.service';
import { EmailService } from '@/email/email.service';
import { ConflictException, ForbiddenException, InternalServerException, NotFoundException, ValidationException } from '@/common/exceptions/app.exception';
import { UserImageType } from '@/users/enums/UserImageType.enum';
import { IUsersService } from '@/users/interfaces/users.interface';
import { toUserEntity } from '@/users/helpers/toUserEntity.helper';
import { NotificationService } from '@/notification/notification.service';
import { NotificationType } from '@/common/enums/notification-type.enum';
import { EMPLOYEE_CODE, EMPLOYEE_CODE_PATTERN, INTERN_CODE_PATTERN } from '@/users/constants/employee-code.constant';

@Injectable()
export class UsersService implements IUsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly roleService: RoleService,
    private readonly configService: ConfigService,
    private readonly filesService: FilesService,
    private readonly emailService: EmailService,
    private readonly notificationService: NotificationService,
  ) { }

  async checkEmailOrUsernameExists(email: string, userName: string, excludeId?: string) {
    // So sánh không phân biệt hoa/thường để không tạo được 2 tài khoản chỉ khác nhau kiểu chữ
    // (vd: "Admin" và "ADMIN") — nếu có sẽ gây nhập nhằng khi đăng nhập.
    const user = await this.prisma.user.findFirst({
      where: {
        OR: [
          { email: { equals: email, mode: 'insensitive' } },
          { userName: { equals: userName, mode: 'insensitive' } }
        ],
        NOT: excludeId ? { id: excludeId } : undefined, // Exclude the current user when checking for updates
      }
    });
    if (!user) {
      return { exists: false, field: undefined };
    }
    if (user.email.toLowerCase() === email?.toLowerCase()) {
      return { exists: true, field: 'email' as const };
    }
    if (user.userName.toLowerCase() === userName?.toLowerCase()) {
      return { exists: true, field: 'username' as const };
    }
    return { exists: false, field: undefined };
  }

  // can tra ve pass de validate trong auth service
  async searchUserByEmailOrUsernameOrId(emailOrUserNameOrId: string) {
    // Người dùng có thể gõ dư khoảng trắng hoặc bị trình duyệt tự viết hoa chữ cái đầu
    // (vd: "Admin@umc.com"), nên cần chuẩn hoá trước khi tra cứu.
    const identifier = emailOrUserNameOrId?.trim();
    if (!identifier) return null;

    const include = { role: { select: { roleName: true } } };

    // Ưu tiên khớp chính xác để kết quả luôn xác định, kể cả khi tồn tại
    // nhiều tài khoản chỉ khác nhau hoa/thường.
    let user = await this.prisma.user.findFirst({
      where: {
        OR: [
          { email: identifier },
          { userName: identifier },
          { id: identifier }
        ]
      },
      include
    });

    // Không khớp chính xác thì thử lại không phân biệt hoa/thường cho email và userName.
    // Riêng id là UUID do hệ thống sinh nên luôn khớp chính xác, không cần fallback.
    if (!user) {
      user = await this.prisma.user.findFirst({
        where: {
          OR: [
            { email: { equals: identifier, mode: 'insensitive' } },
            { userName: { equals: identifier, mode: 'insensitive' } }
          ]
        },
        include
      });
    }

    if (!user) return null;
    const { role, ...userData } = user; // destructure to separate role from user data
    return { ...userData, roleName: role?.roleName };
  }

  async create(createUserDto: CreateUserDto) {
    try {
      const checkEmailOrUsername = await this.checkEmailOrUsernameExists(createUserDto.email, createUserDto.userName);
      if (checkEmailOrUsername.exists) {
        if (checkEmailOrUsername.field === 'email') {
          throw new ConflictException('Email already exists');
        }
        if (checkEmailOrUsername.field === 'username') {
          throw new ConflictException('Username already exists');
        }
      }
      const roleId: (string | null) = await this.roleService.findRoleIdByName(createUserDto.roleName || this.configService.get<string>('NAME_ROLE_USER') || 'EMPLOYEE');
      if (!roleId || roleId === null) {
        throw new NotFoundException('Role not found');
      }
      const saltRounds = parseInt(this.configService.get<string>('BCRYPT_SALT_ROUNDS') || '10', 10);
      const userData = {
        email: createUserDto.email,
        userName: createUserDto.userName,
        roleId,
        password: await ensurePasswordHash(createUserDto.password, saltRounds),
        fullName: createUserDto.fullName ?? null,
        phone: createUserDto.phone ?? null,
        departmentId: createUserDto.departmentId ?? null,
        positionId: createUserDto.positionId ?? null,
        shiftId: createUserDto.shiftId ?? null,
        startDate: createUserDto.startDate ? new Date(createUserDto.startDate) : null,
        isActive: true,
      };
      // Mã nhân viên do hệ thống tự sinh, không nhận từ client.
      // Nếu mã vừa sinh bị user khác chiếm mất (tạo đồng thời) thì sinh lại.
      for (let attempt = 0; attempt < EMPLOYEE_CODE.MAX_GENERATE_RETRIES; attempt++) {
        const employeeCode = await this.generateEmployeeCode(false);
        try {
          const newUser = await this.prisma.user.create({
            data: { ...userData, employeeCode },
            include: { role: { select: { roleName: true } } }
          });
          return toUserEntity(newUser);
        } catch (error: any) {
          if (this.isEmployeeCodeConflict(error)) continue;
          throw error;
        }
      }
      throw new ConflictException('Không sinh được mã nhân viên do trùng lặp, vui lòng thử lại.');
    } catch (error: any) {
      if (error instanceof PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException(`Error creating user: ${error.message}`);
      }
      if (error instanceof ConflictException) {
        throw error;
      }
      throw new InternalServerException(`Failed to create user: ${error.message}`);
    }
  }

  async generateEmployeeCode(isIntern: boolean): Promise<string> {
    const allUsers = await this.prisma.user.findMany({
      select: { employeeCode: true },
      where: { employeeCode: { not: null } },
    });
    const prefix = isIntern ? EMPLOYEE_CODE.INTERN_PREFIX : '';
    const pattern = isIntern ? INTERN_CODE_PATTERN : EMPLOYEE_CODE_PATTERN;
    const maxNum = allUsers
      .filter(u => pattern.test(u.employeeCode!))
      .map(u => parseInt(u.employeeCode!.slice(prefix.length), 10))
      .reduce((max, n) => Math.max(max, n), 0);
    return `${prefix}${String(maxNum + 1).padStart(EMPLOYEE_CODE.DIGITS, '0')}`;
  }

  /** Lỗi trùng unique constraint đúng ở cột employeeCode */
  private isEmployeeCodeConflict(error: unknown): boolean {
    if (!(error instanceof PrismaClientKnownRequestError) || error.code !== 'P2002') return false;
    const target = error.meta?.target;
    if (Array.isArray(target)) return target.includes('employeeCode');
    return typeof target === 'string' && target.includes('employeeCode');
  }

  async findAll() {
    try {
      const listUsers = await this.prisma.user.findMany({ where: { isActive: true }, include: { role: { select: { roleName: true } } } });
      return listUsers ? listUsers.map(user => toUserEntity(user)) : [];
    } catch (error: any) {
      if (error instanceof PrismaClientKnownRequestError && error.code === 'P2025') {
        throw new NotFoundException('Database error: ' + error.message);
      }
      throw new InternalServerException(error.message);
    }
  }

  async findOne(id: string) {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id },
        include: { role: { select: { roleName: true } } }
      });
      if (!user) {
        throw new NotFoundException(`User with ID ${id} not found`);
      }
      return toUserEntity(user);
    } catch (error: any) {
      throw new InternalServerException(error.message);
    }
  }

  async update(id: string, updateUserDto: UpdateUserDto) {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id },
      });
      if (!user) {
        throw new NotFoundException(`User with ID ${id} not found`);
      }
      const checkResult = await this.checkEmailOrUsernameExists(updateUserDto.email || user.email, updateUserDto.userName || user.userName, id);

      // Fix: Check exists property, not the object itself
      if (checkResult.exists) {
        if (checkResult.field === 'email') {
          throw new ConflictException('Email already exists');
        }
        throw new ConflictException('Username already exists');
      }
      const updatedUser = await this.prisma.user.update({
        where: { id },
        data: updateUserDto,
        include: { role: { select: { roleName: true } } }
      });
      return toUserEntity(updatedUser);
    } catch (error: any) {
      throw new InternalServerException(error.message);
    }
  }

  async updateRole(id: string, roleNameOrId: string) {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id },
      });
      if (!user) {
        throw new NotFoundException(`User with ID ${id} not found`);
      }
      const roleId: (string | null) = await this.roleService.findRoleIdByName(roleNameOrId);
      if (!roleId || roleId === null) {
        throw new NotFoundException('Role not found');
      }
      
      const updatedUser = await this.prisma.user.update({
        where: { id },
        data: { roleId },
        include: { role: { select: { roleName: true } } }
      });
      return toUserEntity(updatedUser);
    } catch (error: any) {
      throw new InternalServerException(error.message);
    }
  }

  async remove(id: string, currentUserId: string) {
    if (id === currentUserId) {
      throw new ForbiddenException('Không thể xóa tài khoản của chính mình');
    }
    try {
      const user = await this.prisma.user.findUnique({
        where: { id },
        include: { role: { select: { roleName: true } } }
      });
      if (!user) {
        throw new NotFoundException(`User with ID ${id} not found`);
      }
      throw new ForbiddenException('Không được phép xóa tài khoản người dùng');
    } catch (error: any) {
      if (error instanceof ForbiddenException || error instanceof NotFoundException) throw error;
      throw new InternalServerException(error.message);
    }
  }

  async updateProfile(id: string, dto: UpdateProfileDto) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { employeeCode: true, pendingEmployeeCode: true },
    });
    if (!user) throw new NotFoundException(`User with ID ${id} not found`);

    // Xác định cách xử lý employeeCode
    let employeeCodeData: Record<string, any> = {};
    let responseMessage: string | undefined;

    if (dto.employeeCode !== undefined) {
      if (!user.employeeCode) {
        // Lần đầu thiết lập → lưu thẳng
        employeeCodeData = { employeeCode: dto.employeeCode };
      } else if (user.employeeCode !== dto.employeeCode) {
        // Thay đổi → vào pending, chờ admin duyệt
        employeeCodeData = { pendingEmployeeCode: dto.employeeCode };
        responseMessage = 'Yêu cầu thay đổi mã nhân viên đã được gửi, vui lòng chờ admin duyệt.';
      }
    }

    try {
      const updated = await this.prisma.user.update({
        where: { id },
        data: {
          fullName: dto.fullName,
          phone: dto.phone,
          description: dto.description,
          ...employeeCodeData,
        },
        include: { role: { select: { roleName: true } } },
      });
      return {
        user: toUserEntity(updated),
        pendingEmployeeCode: updated.pendingEmployeeCode,
        message: responseMessage,
      };
    } catch (error: any) {
      if (error instanceof PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Mã nhân viên này đã được sử dụng bởi tài khoản khác.');
      }
      throw new InternalServerException(error.message);
    }
  }

  async approveEmployeeCode(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { pendingEmployeeCode: true },
    });
    if (!user) throw new NotFoundException(`User with ID ${userId} not found`);
    if (!user.pendingEmployeeCode) throw new ValidationException('Không có yêu cầu đổi mã nhân viên đang chờ duyệt.');

    try {
      const updated = await this.prisma.user.update({
        where: { id: userId },
        data: { employeeCode: user.pendingEmployeeCode, pendingEmployeeCode: null },
        include: { role: { select: { roleName: true } } },
      });
      return toUserEntity(updated);
    } catch (error: any) {
      if (error instanceof PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Mã nhân viên này đã được sử dụng bởi tài khoản khác.');
      }
      throw new InternalServerException(error.message);
    }
  }

  async rejectEmployeeCode(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { pendingEmployeeCode: true } });
    if (!user) throw new NotFoundException(`User with ID ${userId} not found`);
    if (!user.pendingEmployeeCode) throw new ValidationException('Không có yêu cầu đang chờ duyệt.');

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { pendingEmployeeCode: null },
      include: { role: { select: { roleName: true } } },
    });
    return toUserEntity(updated);
  }

  async getPendingUsers() {
    const users = await this.prisma.user.findMany({
      where: { isActive: false },
      include: {
        role: { select: { roleName: true } },
        department: { select: { name: true } },
        position: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return users.map(u => ({
      ...toUserEntity(u),
      departmentName: (u as any).department?.name ?? null,
      positionName: (u as any).position?.name ?? null,
    }));
  }

  async approveAccount(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException(`User with ID ${userId} not found`);
    if (user.isActive) throw new ValidationException('Tài khoản này đã được duyệt rồi.');
    // Chặn duyệt khi chưa biết là sinh viên thực tập hay người lao động — đó chính là
    // thông tin admin cần để quyết định, và mã nhân viên cũng chưa được cấp.
    if (user.isIntern === null) {
      throw new ValidationException('Người dùng chưa hoàn thiện hồ sơ (chưa chọn sinh viên thực tập / người lao động), không thể duyệt.');
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { isActive: true },
      include: { role: { select: { roleName: true } } },
    });

    try { await this.emailService.sendAccountApproved(user.email, user.fullName ?? user.userName); } catch (_) {}
    try {
      await this.notificationService.create(
        userId,
        NotificationType.ACCOUNT_APPROVED,
        'Tài khoản đã được duyệt',
        'Chào mừng bạn! Tài khoản của bạn đã được admin phê duyệt. Hãy đăng nhập để bắt đầu.',
        '/dashboard',
      );
    } catch (_) {}

    return toUserEntity(updated);
  }

  async rejectAccount(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException(`User with ID ${userId} not found`);

    try {
      await this.emailService.sendAccountRejected(user.email, user.fullName ?? user.userName);
    } catch (_) {}

    await this.prisma.user.delete({ where: { id: userId } });
  }

  async updateAvatarOrBG(id: string, fileAvatar: Express.Multer.File, updateUserAvatarOrBGDto: UpdateUserAvatarOrBGDto) {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id },
      });
      if (!user) {
        throw new NotFoundException(`User with ID ${id} not found`);
      }
      if (!fileAvatar) {
        throw new ValidationException('No file uploaded');
      }
      const uploadedFile = await this.filesService.uploadSingleFile(`users/${id}/profile`, updateUserAvatarOrBGDto.typeImg, fileAvatar, id);
      const updatedUser = await this.prisma.user.update({
        where: { id },
        data: {
          ...(updateUserAvatarOrBGDto.typeImg === UserImageType.AVATAR ? { avatarUrl: uploadedFile.fileUrl } : { backgroundUrl: uploadedFile.fileUrl }),
        },
        include: { role: { select: { roleName: true } } }
      });
      return toUserEntity(updatedUser);

    } catch (error: any) {
      console.error('Error updating user avatar:', error);
      throw new InternalServerException(error.message);
    }
  }
}
