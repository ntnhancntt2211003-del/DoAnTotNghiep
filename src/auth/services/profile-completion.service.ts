import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '@/prisma/prisma.service';
import { UsersService } from '@/users/users.service';
import { CompleteProfileDto } from '@/auth/dto/complete-profile.dto';
import { NotFoundException, UnauthorizedException, ValidationException } from '@/common/exceptions/app.exception';
import { TokenPurpose } from '@/auth/enums/token-purpose.enum';
import { WorkerType, workerTypeToIsIntern } from '@/users/enums/worker-type.enum';
import { IProfileCompletionService, IProfileDraft } from '@/auth/interfaces/auth.interface';
import { EMPLOYEE_CODE } from '@/users/constants/employee-code.constant';
import ms from 'ms';

@Injectable()
export class ProfileCompletionService implements IProfileCompletionService {
    private readonly profileTokenSecret: string;
    private readonly profileTokenExpire: string;

    constructor(
        private readonly prismaService: PrismaService,
        private readonly configService: ConfigService,
        private readonly jwtService: JwtService,
        private readonly usersService: UsersService,
    ) {
        this.profileTokenSecret = this.configService.get<string>('JWT_PROFILE_TOKEN_SECRET')!;
        this.profileTokenExpire = this.configService.get<string>('JWT_PROFILE_TOKEN_EXPIRE')!;
        if (!this.profileTokenSecret || this.profileTokenSecret.trim() === '') {
            throw new Error('JWT_PROFILE_TOKEN_SECRET is not defined in environment variables');
        }
        if (!this.profileTokenExpire || this.profileTokenExpire.trim() === '') {
            throw new Error('JWT_PROFILE_TOKEN_EXPIRE is not defined in environment variables');
        }
    }

    /**
     * Token ngắn hạn dùng riêng cho bước hoàn thiện hồ sơ.
     * Ký bằng secret riêng để không thể dùng thay access token, và mang claim `purpose`
     * để không dùng lẫn với các loại token ngắn hạn khác sau này.
     */
    generateToken(userId: string): string {
        return this.jwtService.sign(
            { userId, purpose: TokenPurpose.COMPLETE_PROFILE },
            { secret: this.profileTokenSecret, expiresIn: ms(this.profileTokenExpire as ms.StringValue) / 1000 },
        );
    }

    private verifyToken(token: string): string {
        let payload: any;
        try {
            payload = this.jwtService.verify(token, { secret: this.profileTokenSecret });
        } catch {
            throw new UnauthorizedException('Link hoàn thiện hồ sơ đã hết hạn. Vui lòng đăng nhập Google lại.');
        }
        if (!payload || typeof payload !== 'object' || typeof payload.userId !== 'string' ||
            payload.purpose !== TokenPurpose.COMPLETE_PROFILE) {
            throw new UnauthorizedException('Token hoàn thiện hồ sơ không hợp lệ');
        }
        return payload.userId;
    }

    /** Lấy thông tin sẵn có (email, tên từ Google) để điền trước vào form */
    async getDraft(token: string): Promise<IProfileDraft> {
        const userId = this.verifyToken(token);
        const user = await this.prismaService.user.findUnique({
            where: { id: userId },
            select: { id: true, email: true, fullName: true, phone: true, avatarUrl: true, isIntern: true, departmentId: true, positionId: true },
        });
        if (!user) throw new NotFoundException('Tài khoản');
        if (user.isIntern !== null) {
            throw new ValidationException('Hồ sơ này đã được hoàn thiện rồi.');
        }
        return {
            email: user.email,
            fullName: user.fullName,
            phone: user.phone,
            avatarUrl: user.avatarUrl,
            departmentId: user.departmentId,
            positionId: user.positionId,
        };
    }

    async complete(dto: CompleteProfileDto): Promise<{ message: string }> {
        const userId = this.verifyToken(dto.token);

        const user = await this.prismaService.user.findUnique({ where: { id: userId } });
        if (!user) throw new NotFoundException('Tài khoản');
        if (user.isIntern !== null) {
            throw new ValidationException('Hồ sơ này đã được hoàn thiện rồi.');
        }

        const isIntern = workerTypeToIsIntern(dto.workerType);

        // Mã nhân viên chỉ được cấp ở đây vì prefix phụ thuộc vào loại vừa chọn.
        // Mã có thể bị tài khoản khác chiếm mất khi tạo đồng thời nên cần thử lại.
        for (let attempt = 0; attempt < EMPLOYEE_CODE.MAX_GENERATE_RETRIES; attempt++) {
            const employeeCode = await this.usersService.generateEmployeeCode(isIntern);
            try {
                await this.prismaService.user.update({
                    where: { id: userId },
                    data: {
                        isIntern,
                        employeeCode,
                        fullName: dto.fullName,
                        phone: dto.phone ?? null,
                        departmentId: dto.departmentId ?? null,
                        positionId: dto.positionId ?? null,
                    },
                });
                return {
                    message: dto.workerType === WorkerType.INTERN
                        ? 'Đã lưu hồ sơ sinh viên thực tập. Vui lòng chờ admin duyệt tài khoản.'
                        : 'Đã lưu hồ sơ người lao động. Vui lòng chờ admin duyệt tài khoản.',
                };
            } catch (error: any) {
                if (this.isEmployeeCodeConflict(error)) continue;
                throw error;
            }
        }
        throw new ValidationException('Không sinh được mã nhân viên do trùng lặp, vui lòng thử lại.');
    }

    private isEmployeeCodeConflict(error: any): boolean {
        return error?.code === 'P2002' && String(error?.meta?.target ?? '').includes('employeeCode');
    }
}
