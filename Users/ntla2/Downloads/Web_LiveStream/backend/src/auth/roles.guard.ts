import { Injectable, CanActivate, ExecutionContext, UnauthorizedException, ForbiddenException, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { timingSafeEqual } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { EXTENSION_ROLES, verifyExtensionToken } from './extension-token.js';

export function safeEqual(a: unknown, b: string | undefined): boolean {
  if (typeof a !== 'string' || !b) return false;
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/**
 * Ai được gọi backend:
 * - Proxy Next.js (`/api/backend/*`): gửi `x-internal-key` = INTERNAL_API_KEY và `x-user-role` lấy từ phiên đăng nhập.
 *   Chỉ khi khóa đúng mới tin `x-user-role` — gọi thẳng lên Render thì không giả role được.
 * - Extension Chrome: route có @ExtensionAccess, gửi `x-extension-token` = mã kết nối cá nhân (CRM ký, xem extension-token.ts).
 *   Chỉ tài khoản đang có vai trò LIVE_MANAGER, MANAGER hoặc ADMIN được đẩy comment.
 * - Route @Public: ai cũng gọi được.
 * Chưa đặt INTERNAL_API_KEY / EXTENSION_TOKEN → chạy chế độ cũ (tin header) và log cảnh báo, để deploy không làm sập production.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  private readonly logger = new Logger(RolesGuard.name);
  private warned = false;

  constructor(private reflector: Reflector, private prisma?: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') return true;
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>('isPublic', targets)) return true;

    const request = context.switchToHttp().getRequest();
    const headers = request.headers ?? {};
    const internalKey = process.env.INTERNAL_API_KEY;
    const extensionToken = process.env.EXTENSION_TOKEN;
    this.warnIfOpen(internalKey, extensionToken);

    if (this.reflector.getAllAndOverride<boolean>('extensionAccess', targets)) {
      const token = headers['x-extension-token'];
      if (!internalKey) {
        // Chưa bật xác thực: giữ chế độ cũ (EXTENSION_TOKEN dùng chung hoặc mở)
        if (!extensionToken || safeEqual(token, extensionToken)) return true;
      } else if (token) {
        const userId = verifyExtensionToken(token, internalKey);
        if (!userId) throw new UnauthorizedException('Mã kết nối extension sai hoặc đã hết hạn — lấy mã mới trong CRM (Kết nối LIVE)');
        const user = await this.prisma?.user.findUnique({ where: { id: userId }, select: { role: true } });
        if (!EXTENSION_ROLES.includes(user?.role ?? '')) {
          throw new ForbiddenException('Chỉ tài khoản có vai trò "Quản lý Phiên Live", "Quản lý" hoặc "Admin" được đẩy comment từ extension');
        }
        return true;
      }
      // Không có mã extension → coi như gọi từ CRM qua proxy (kiểm tra bên dưới)
    }

    if (internalKey && !safeEqual(headers['x-internal-key'], internalKey)) {
      throw new UnauthorizedException('Thiếu hoặc sai khóa truy cập backend');
    }

    const userRole = typeof headers['x-user-role'] === 'string' ? headers['x-user-role'] : 'GUEST';
    if (userRole === 'GUEST') {
      throw new UnauthorizedException('Vui lòng đăng nhập');
    }

    const requiredRoles = this.reflector.getAllAndOverride<string[]>('roles', targets);
    if (!requiredRoles || userRole === 'ADMIN' || userRole === 'MANAGER') return true;
    if (!requiredRoles.includes(userRole)) {
      throw new ForbiddenException('Bạn không có quyền thực hiện thao tác này!');
    }
    return true;
  }

  private warnIfOpen(internalKey?: string, extensionToken?: string) {
    if (this.warned) return;
    this.warned = true;
    if (!internalKey) this.logger.warn('INTERNAL_API_KEY chưa đặt — backend đang tin header x-user-role (ai cũng giả được)');
    if (!internalKey && !extensionToken) this.logger.warn('EXTENSION_TOKEN chưa đặt — API extension không cần token');
  }
}
