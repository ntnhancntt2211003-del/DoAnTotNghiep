import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { WorkerType } from '@/users/enums/worker-type.enum';

export class CompleteProfileDto {
    @ApiProperty({ description: 'Token hoàn thiện hồ sơ nhận được sau khi đăng nhập Google lần đầu' })
    @IsNotEmpty({ message: 'Thiếu token hoàn thiện hồ sơ' })
    @IsString({ message: 'Token phải là chuỗi' })
    token!: string;

    @ApiProperty({ enum: WorkerType, description: 'Sinh viên thực tập hay người lao động — bắt buộc chọn' })
    @IsNotEmpty({ message: 'Vui lòng chọn sinh viên thực tập hoặc người lao động' })
    @IsEnum(WorkerType, { message: 'Loại tài khoản không hợp lệ' })
    workerType!: WorkerType;

    @ApiProperty({ example: 'Nguyễn Văn A' })
    @IsNotEmpty({ message: 'Vui lòng nhập họ tên' })
    @IsString({ message: 'Họ tên phải là chuỗi' })
    @MinLength(2, { message: 'Họ tên phải có ít nhất 2 ký tự' })
    @MaxLength(100, { message: 'Họ tên tối đa 100 ký tự' })
    fullName!: string;

    @ApiPropertyOptional({ example: '0901234567' })
    @IsOptional()
    @IsString({ message: 'Số điện thoại phải là chuỗi' })
    @MaxLength(15, { message: 'Số điện thoại tối đa 15 ký tự' })
    phone?: string;

    @ApiPropertyOptional({ description: 'ID phòng ban' })
    @IsOptional()
    @IsUUID('4', { message: 'Phòng ban không hợp lệ' })
    departmentId?: string;

    @ApiPropertyOptional({ description: 'ID vị trí công việc' })
    @IsOptional()
    @IsUUID('4', { message: 'Vị trí công việc không hợp lệ' })
    positionId?: string;
}
