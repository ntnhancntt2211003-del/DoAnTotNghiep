import { SessionService } from '@/session/session.service';
import { UsersService } from '@/users/users.service';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { RegisterDto, VerifyRegisterOtpDto, ResendRegisterOtpDto, VerifyEmailDto, ChangePasswordVerifyDto } from '@/auth/dto/create-auth.dto';
import type { GoogleUser } from '@/auth/passport/google/google-user.interface';
import { comparePassword } from '@/lib/bcrypt/bcrypt';
import type { Response } from 'express';
import { AppException, ConflictException, InternalServerException, NotFoundException, UnauthorizedException, ValidationException } from '@/common/exceptions/app.exception';
import { TokenService } from '@/auth/services/token.service';
import { GoogleService } from '@/auth/services/google.service';
import { PasswordService } from '@/auth/services/password.service';
import { RegisterService } from '@/auth/services/register.service';
import { IAuthService, ISanitizedUser } from '@/auth/interfaces/auth.interface';
import { AccountType } from '@/common/enums/account-type.enum';

@Injectable()
export class AuthService implements IAuthService {
    private readonly logger = new Logger(AuthService.name);
    private readonly refreshTokenName: string;
    private readonly refreshTokenSecret: string;


    constructor(
        // Services for specific features
        private readonly tokenService: TokenService,
        private readonly googleService: GoogleService,
        private readonly passwordService: PasswordService,
        private readonly registerService: RegisterService,
        // Common services
        private readonly jwtService: JwtService,
        private readonly configService: ConfigService,
        private readonly usersService: UsersService,
        private readonly sessionService: SessionService
    ) {
        this.refreshTokenName = this.configService.get<string>('NAME_COOKIE_REFRESH_TOKEN_BROWSER')!;
        this.refreshTokenSecret = this.configService.get<string>('JWT_REFRESH_TOKEN_SECRET')!;

        if (!this.refreshTokenName || this.refreshTokenName.trim() === '') {
            throw new Error('Refresh token cookie name is not defined in environment variables');
        }
        if (!this.refreshTokenSecret || this.refreshTokenSecret.trim() === '') {
            throw new Error('JWT refresh token secret is not defined in environment variables');
        }
    }

    async registerWithOTP(registerDto: RegisterDto): Promise<{ message: string }> {
        try {
            return this.registerService.register(registerDto);
        } catch (error: any) {
            if (error instanceof ConflictException || error instanceof NotFoundException || error instanceof ValidationException) {
                throw error;
            }
            throw new InternalServerException(`Failed to register user: ${error.message}`);
        }
    }

    async verifyRegisterOtp(verifyRegisterOtpDto: VerifyRegisterOtpDto) {
        try {
            return this.registerService.verifyOtp(verifyRegisterOtpDto);
        } catch (error: any) {
            if (error instanceof ConflictException || error instanceof NotFoundException) {
                throw error;
            }
            throw new InternalServerException(`Failed to verify registration OTP: ${error.message}`);
        }
    }

    async resendRegisterOtp(resendRegisterOtpDto: ResendRegisterOtpDto) {
        try {
            return this.registerService.resendOtp(resendRegisterOtpDto.email);
        } catch (error) {
            if (error instanceof ConflictException) {
                throw error;
            }
            throw new InternalServerException(`Failed to resend OTP: ${(error as Error).message}`);
        }
    }

    async sendChangePasswordOtp(verifyEmailDto: VerifyEmailDto) {
        try {
            return this.passwordService.sendOtp(verifyEmailDto);
        } catch (error: any) {
            if (error instanceof ConflictException || error instanceof ValidationException) {
                throw error;
            }
            throw new InternalServerException(`Failed to send change password OTP: ${error.message}`);
        }
    }

    async verifyChangePasswordOtp(changePasswordVerifyDto: ChangePasswordVerifyDto) {
        try {
            return this.passwordService.verifyAndChange(changePasswordVerifyDto);
        } catch (error: any) {
            if (error instanceof ConflictException ||
                error instanceof NotFoundException ||
                error instanceof ValidationException) {
                throw error;
            }
            throw new InternalServerException(`Failed to verify change password OTP: ${error.message}`);
        }
    }

    async validateUser(userNameOrEmail: string, password: string) {
        const user = await this.usersService.searchUserByEmailOrUsernameOrId(userNameOrEmail);
        if (!user) {
            // Client luôn nhận message chung chung để không lộ tài khoản nào có thật,
            // nhưng dev cần biết chính xác nguyên nhân nên log riêng ở môi trường development.
            this.logLoginFailure(`Không có tài khoản nào khớp ${JSON.stringify(userNameOrEmail)}`);
            return null;
        }
        if (user.accountType !== AccountType.LOCAL) {
            throw new ConflictException('This account uses Google Sign-In',);
        }
        if (!user.password) {
            throw new ConflictException('This account does not support password login');
        }
        const authPass = await comparePassword(password, user.password);
        if (!authPass) {
            this.logLoginFailure(`Sai mật khẩu cho tài khoản "${user.userName}" (${user.email})`);
            return null;
        }
        if (!user.isActive) {
            throw new ValidationException('Tài khoản của bạn đang chờ admin duyệt. Vui lòng chờ thông báo qua email.');
        }
        return user as ISanitizedUser;
    }

    async login(user: ISanitizedUser, res: Response, deviceId: string) {
        try {
            return this.tokenService.login(user, res, deviceId);
        } catch (error: any) {
            throw new InternalServerException(`Failed to login user: ${error.message}`);
        }
    }

    async refreshToken(oldCookieRefreshToken: string, res: Response) {
        try {
            if (!oldCookieRefreshToken || oldCookieRefreshToken.trim() === '' || oldCookieRefreshToken === 'undefined') {
                throw new UnauthorizedException('Refresh token is missing !');
            }
            let decodedRefreshToken: any;
            try {
                decodedRefreshToken = this.jwtService.verify(oldCookieRefreshToken, { secret: this.refreshTokenSecret });
            } catch {
                res.clearCookie(this.refreshTokenName); // Clear expired/tampered refresh token cookie in client
                throw new UnauthorizedException('Refresh token is invalid or expired');
            }
            if (!decodedRefreshToken || typeof decodedRefreshToken === 'string' || !decodedRefreshToken.userId || 
                !decodedRefreshToken._sub || !decodedRefreshToken.deviceId || typeof decodedRefreshToken.userId !== 'string' ||
                typeof decodedRefreshToken._sub !== 'object' || typeof decodedRefreshToken._sub.email !== 'string' ||
                typeof decodedRefreshToken._sub.roleName !== 'string' || typeof decodedRefreshToken.deviceId !== 'string'
            ) {
                console.error('Decoded refresh token payload is invalid:', decodedRefreshToken);
                res.clearCookie(this.refreshTokenName); // Clear invalid refresh token cookie in client
                throw new UnauthorizedException('Invalid refresh token payload');
            }
            const session = await this.sessionService.findSessionByRefreshTokenAndDeviceId(oldCookieRefreshToken, decodedRefreshToken.deviceId);
            if (!session) {
                res.clearCookie(this.refreshTokenName); // Clear invalid refresh token cookie in client
                throw new UnauthorizedException('Invalid refresh token or session not found');
            }
            const userFetch = await this.usersService.searchUserByEmailOrUsernameOrId(decodedRefreshToken.userId);
            if (!userFetch || userFetch.id !== decodedRefreshToken.userId) {
                res.clearCookie(this.refreshTokenName); // Clear invalid refresh token cookie in client
                throw new UnauthorizedException('User not found for the given refresh token');
            }
            res.clearCookie(this.refreshTokenName); // Clear old refresh token cookie
            return await this.login(userFetch as ISanitizedUser, res, decodedRefreshToken.deviceId); // Reuse login logic to generate new tokens and set cookie
        } catch (error: any) {
            if (error instanceof AppException) {
                throw error; // Keep the original status code (401) instead of masking it as 500
            }
            throw new InternalServerException(`Failed to refresh token: ${error.message}`);
        }
    }

    // Google login flow:
    async googleLogin(googleUser: GoogleUser, res: Response, deviceId: string) {
        try {
            return this.googleService.login(googleUser, res, deviceId);
        } catch (error) {
            throw new InternalServerException(`Failed to login with Google: ${(error as Error).message}`);
        }
    }

    async logout(user: ISanitizedUser, oldCookieRefreshToken: string, res: Response) {
        try {
            return this.tokenService.logout(user.id, oldCookieRefreshToken, res);
        } catch (error: any) {
            throw new InternalServerException(`Failed to logout user: ${error.message}`);
        }
    }

    async logoutAll(user: ISanitizedUser, res: Response) {
        try {
            return this.tokenService.logoutAll(user.id, res);
        } catch (error: any) {
            throw new InternalServerException(`Failed to logout user from all sessions: ${error.message}`);
        }
    }

    // Chỉ log ở development để không ghi email người dùng vào log production
    private logLoginFailure(reason: string): void {
        if (this.configService.get<string>('MODE') === 'development') {
            this.logger.warn(`Đăng nhập thất bại: ${reason}`);
        }
    }
}
