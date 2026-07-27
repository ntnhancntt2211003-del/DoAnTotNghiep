// ============================================================
// EMPLOYEE CODE CONSTANTS
// Quy tắc sinh mã nhân viên tự động cho module Users
// ============================================================

export const EMPLOYEE_CODE = {
    /** Số chữ số của phần số trong mã nhân viên (vd: 00012) */
    DIGITS: 5,
    /** Tiền tố mã nhân viên cho thực tập sinh (vd: U00012) */
    INTERN_PREFIX: 'U',
    /** Số lần sinh lại mã khi bị trùng do tạo user đồng thời */
    MAX_GENERATE_RETRIES: 5,
} as const;

/** Mã nhân viên chính thức: 5 chữ số (vd: 00012) */
export const EMPLOYEE_CODE_PATTERN = new RegExp(`^\\d{${EMPLOYEE_CODE.DIGITS}}$`);

/** Mã nhân viên thực tập: tiền tố + 5 chữ số (vd: U00012) */
export const INTERN_CODE_PATTERN = new RegExp(
    `^${EMPLOYEE_CODE.INTERN_PREFIX}\\d{${EMPLOYEE_CODE.DIGITS}}$`,
);
