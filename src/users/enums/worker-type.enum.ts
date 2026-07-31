/**
 * Loại người dùng trong hệ thống.
 * DB lưu ở cột User.isIntern (Boolean?) — null nghĩa là chưa chọn, đang chờ hoàn thiện hồ sơ.
 * API dùng enum thay vì boolean cho rõ nghĩa ở cả request lẫn response.
 */
export enum WorkerType {
    INTERN = 'intern',      // Sinh viên thực tập — mã nhân viên có prefix U
    EMPLOYEE = 'employee',  // Người lao động — mã nhân viên chỉ có số
}

export const workerTypeToIsIntern = (type: WorkerType): boolean => type === WorkerType.INTERN;

export const isInternToWorkerType = (isIntern: boolean | null | undefined): WorkerType | null => {
    if (isIntern === null || isIntern === undefined) return null;
    return isIntern ? WorkerType.INTERN : WorkerType.EMPLOYEE;
};
