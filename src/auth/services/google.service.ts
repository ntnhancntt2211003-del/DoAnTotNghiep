import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '@/prisma/prisma.service';
import { TokenService } from '@/auth/services/token.service';
import { UsersService } from '@/users/users.service';
import { GoogleUser } from '@/auth/passport/google/google-user.interface';
import { ConflictException, NotFoundException } from '@/common/exceptions/app.exception';
import { AccountType } from '@/common/enums/account-type.enum';
import { Response } from 'express';
import { IGoogleLoginResult, IGoogleService, ISanitizedUser } from '@/auth/interfaces/auth.interface';
import { ProfileCompletionService } from '@/auth/services/profile-completion.service';

@Injectable()
export class GoogleService implements IGoogleService {
    private readonly defaultRoleName: string;

    constructor(
        private readonly prismaService: PrismaService,
        private readonly configService: ConfigService,
        private readonly tokenService: TokenService,
        private readonly usersService: UsersService,
        private readonly profileCompletionService: ProfileCompletionService,
    ) {
        this.defaultRoleName = this.configService.get('NAME_ROLE_USER')!;
        if (!this.defaultRoleName) {
            throw new Error('Default role name is not defined in environment variables');
        }
    }

    async login(googleUser: GoogleUser, res: Response, deviceId: string): Promise<IGoogleLoginResult> {
        // So khớp email không phân biệt hoa/thường để không tạo trùng tài khoản
        // khi email Google chỉ khác kiểu chữ so với email đã lưu trong DB.
        let user = await this.prismaService.user.findFirst({
            where: { email: { equals: googleUser.email, mode: 'insensitive' } },
            include: { role: { select: { roleName: true } } },
        });

        if (user && user.accountType === AccountType.LOCAL) {
            throw new ConflictException('This email is already associated with a local account. Please sign in using your email and password instead of Google Login.');
        }

        if (!user) {
            user = await this.createGoogleUser(googleUser);
        }

        // Chưa chọn sinh viên thực tập / người lao động thì phải hoàn thiện hồ sơ trước,
        // để admin biết đang duyệt loại tài khoản nào.
        if (user.isIntern === null) {
            return { needsProfile: true, profileToken: this.profileCompletionService.generateToken(user.id) };
        }

        if (!user.isActive) {
            return { pending: true };
        }

        const sanitizedUser = {
            ...user,
            roleName: user.role?.roleName ?? null,
        } as ISanitizedUser;

        return this.tokenService.login(sanitizedUser, res, deviceId);
    }

    private async createGoogleUser(googleUser: GoogleUser) {
        const defaultRole = await this.prismaService.role.findUnique({
            where: { roleName: this.defaultRoleName },
        });
        if (!defaultRole) throw new NotFoundException('Default role');

        const baseUsername = googleUser.email.split('@')[0];
        const username = `${baseUsername}_${Date.now()}`;

        return this.prismaService.user.create({
            data: {
                email: googleUser.email,
                userName: username,
                googleId: googleUser.googleId,
                accountType: AccountType.GOOGLE,
                avatarUrl: googleUser.avatarUrl,
                fullName: googleUser.firstName ? `${googleUser.firstName} ${googleUser.lastName ?? ''}`.trim() : null,
                roleId: defaultRole.id,
                password: null,
                isActive: false,
                // Đăng nhập Google không hỏi được là sinh viên thực tập hay người lao động,
                // mà prefix mã nhân viên lại phụ thuộc vào đó (U00001 vs 00001).
                // Nên để trống cả hai, cấp mã đúng loại ở bước hoàn thiện hồ sơ.
                isIntern: null,
                employeeCode: null,
            },
            include: { role: { select: { roleName: true } } },
        });
    }
}
