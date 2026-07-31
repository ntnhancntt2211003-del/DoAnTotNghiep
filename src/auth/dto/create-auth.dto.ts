import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger"
import { IsBoolean, IsEmail, IsNotEmpty, IsOptional, IsString, Length, Matches, MaxLength, MinLength } from "class-validator"

export class RegisterDto {

    @ApiProperty({ example: 'example', description: 'The username of the new user' })
    @IsNotEmpty({ message: 'Username must not be empty' })
    @IsString({ message: 'Username must be a string' })
    @MaxLength(100, { message: 'Username must be at most 100 characters long' })
    @MinLength(3, { message: 'Username must be at least 3 characters long' })
    @Matches(/^[a-zA-Z0-9_]+$/, { message: 'Username can only contain letters, numbers and underscore' })
    userName!: string

    @ApiProperty({ example: 'example@gmail.com', description: 'The email of the new user' })
    @IsNotEmpty({ message: 'Email must not be empty' })
    @IsString({ message: 'Email must be a string' })
    @MaxLength(100, { message: 'Email must be at most 100 characters long' })
    @MinLength(5, { message: 'Email must be at least 5 characters long' })
    @IsEmail({}, { message: 'Email must be a valid email address' })
    email!: string

    @ApiProperty({ example: '654321', description: 'The password of the new user' })
    @IsNotEmpty({ message: 'Password must not be empty' })
    @IsString({ message: 'Password must be a string' })
    @MaxLength(50, { message: 'Password must be at most 50 characters long' })
    @MinLength(6, { message: 'Password must be at least 6 characters long' })
    password!: string

    @ApiProperty({ example: 'Nguyễn Văn A', description: 'Full name of the employee' })
    @IsNotEmpty({ message: 'Full name must not be empty' })
    @IsString()
    @MaxLength(100)
    fullName!: string

    @ApiPropertyOptional({ example: '0901234567' })
    @IsOptional()
    @IsString()
    @MaxLength(20)
    phone?: string

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    departmentId?: string

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    positionId?: string

    @ApiPropertyOptional({ example: false, description: 'true nếu là sinh viên thực tập' })
    @IsOptional()
    @IsBoolean()
    isIntern?: boolean
}

export class VerifyRegisterOtpDto {
    @ApiProperty({ example: 'example@gmail.com', description: 'Email used during registration' })
    @IsNotEmpty({ message: 'Email must not be empty' })
    @IsEmail({}, { message: 'Email must be a valid email address' })
    email!: string;

    @ApiProperty({ example: '123456', description: 'OTP code sent to email' })
    @IsNotEmpty({ message: 'OTP must not be empty' })
    @IsString({ message: 'OTP must be a string' })
    @Matches(/^\d+$/, { message: 'OTP must contain only digits' })
    otp!: string;
}

export class ResendRegisterOtpDto {
    @ApiProperty({ example: 'example@gmail.com', description: 'Email used during registration' })
    @IsNotEmpty({ message: 'Email must not be empty' })
    @IsEmail({}, { message: 'Email must be a valid email address' })
    email!: string;
}

export class LoginDto {
    @ApiProperty({ example: 'example', description: 'The username or email of the user' })
    @IsNotEmpty({ message: 'Username or email must not be empty' })
    @IsString({ message: 'Username or email must be a string' })
    @MaxLength(100, { message: 'Username or email must be at most 100 characters long' })
    // Không đặt MinLength ở đây: ràng buộc độ dài thuộc về lúc ĐĂNG KÝ.
    // Nếu login chặt hơn dữ liệu đã có trong DB thì những tài khoản hợp lệ
    // nhưng tên ngắn (vd: "HR" - 2 ký tự) sẽ không bao giờ đăng nhập được.
    userNameOrEmail!: string

    @ApiProperty({ example: '654321', description: 'The password of the user' })
    @IsNotEmpty({ message: 'Password must not be empty' })
    @IsString({ message: 'Password must be a string' })
    @MaxLength(50, { message: 'Password must be at most 50 characters long' })
    @MinLength(6, { message: 'Password must be at least 6 characters long' })
    password!: string
}

export class VerifyEmailDto {
    @ApiProperty({ example: 'example@gmail.com', description: 'The email to verify' })
    @IsNotEmpty({ message: 'Email must not be empty' })
    @IsEmail({}, { message: 'Email must be a valid email address' })
    @MaxLength(100, { message: 'Email must be at most 100 characters long' })
    @MinLength(5, { message: 'Email must be at least 5 characters long' })
    email!: string;
}

export class ChangePasswordVerifyDto {
    @ApiProperty({ example: 'example@gmail.com', description: 'The email of the user' })
    @IsEmail({}, { message: 'Email must be a valid email address' })
    email!: string;
    
    @ApiProperty({ example: '123456', description: 'The OTP code' })
    @IsString({ message: 'OTP must be a string' })
    @Length(6, 6, { message: 'OTP must be exactly 6 characters long' })
    otp!: string;
    
    @ApiProperty({ example: 'newpassword123', description: 'The new password' })
    @IsString({ message: 'New password must be a string' })
    @MinLength(6, { message: 'New password must be at least 6 characters long' })
    newPassword!: string;
}