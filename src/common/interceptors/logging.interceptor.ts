import { Injectable, NestInterceptor, ExecutionContext, CallHandler, Logger, HttpException } from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap, catchError } from 'rxjs/operators';
import { Request, Response } from 'express';
import { AppException } from '@/common/exceptions/app.exception';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<any> {
    const request = context.switchToHttp().getRequest<Request>();
    const response = context.switchToHttp().getResponse<Response>();

    const startTime = Date.now();

    return next.handle().pipe(
      tap(() => {
        const duration = Date.now() - startTime;

        this.logger.log(
          `${request.method} ${request.url} → ${response.statusCode} | ${duration}ms`,
        );
      }),
      catchError((error) => {
        const duration = Date.now() - startTime;
        const statusCode = this.resolveStatusCode(error);
        const line = `${request.method} ${request.url} → ${statusCode} | ${duration}ms`;

        // 4xx là lỗi client, log warn cho đỡ nhiễu; chỉ 5xx mới log error
        if (statusCode >= 500) {
          this.logger.error(line);
        } else {
          this.logger.warn(line);
        }

        throw error;
      }),
    );
  }

  private resolveStatusCode(error: unknown): number {
    if (error instanceof AppException) return error.statusCode;
    if (error instanceof HttpException) return error.getStatus();
    return 500;
  }
}