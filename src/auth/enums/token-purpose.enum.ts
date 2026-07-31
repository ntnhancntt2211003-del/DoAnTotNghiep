/**
 * Mục đích của các token ngắn hạn không phải access/refresh token.
 * Claim `purpose` được kiểm tra khi verify để một loại token không dùng thay cho loại khác.
 */
export enum TokenPurpose {
    COMPLETE_PROFILE = 'complete_profile',
}
