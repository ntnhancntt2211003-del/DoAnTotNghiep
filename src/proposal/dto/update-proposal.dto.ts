import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

/** Người gửi tự sửa kiến nghị của mình khi HR chưa xử lý */
export class UpdateProposalDto {
  @ApiPropertyOptional({ example: 'Đề xuất cải thiện khu vực nghỉ giải lao' })
  @IsOptional() @IsString() @MinLength(5, { message: 'Tiêu đề tối thiểu 5 ký tự' }) @MaxLength(200)
  title?: string;

  @ApiPropertyOptional({ example: 'Nội dung đề xuất chi tiết...' })
  @IsOptional() @IsString() @IsNotEmpty({ message: 'Nội dung không được để trống' }) @MaxLength(5000)
  content?: string;
}
