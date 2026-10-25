import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { googleUser } from './types/auth';
import { JwtService } from '@nestjs/jwt';
import { UserService } from 'src/user/user.service';
import { AccountService } from 'src/user/account.service';
import { type jwtPayload } from '@/types';
import { randomUUID } from 'crypto';
import { PrismaService } from 'prisma/prisma.service';

type loginToken = {
  accessToken: string;
  refreshToken: string;
};

@Injectable()
export class AuthService {
  private oneTimeCodes = new Map<
    string,
    { accessToken: string; refreshToken: string; expiresAt: number }
  >();
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly userService: UserService,
    private readonly accountService: AccountService,
  ) {}

  createOneTimeCode(accessToken: string, refreshToken: string): string {
    const code = randomUUID();
    const expiresAt = Date.now() + 30 * 1000;
    this.oneTimeCodes.set(code, { accessToken, refreshToken, expiresAt });

    setTimeout(() => {
      this.oneTimeCodes.delete(code);
    }, 30 * 1000);

    return code;
  }

  exchangeCode(code: string): loginToken {
    const data = this.oneTimeCodes.get(code);
    if (!data) {
      throw new UnauthorizedException('Invalid or expired code');
    }
    if (Date.now() > data.expiresAt) {
      this.oneTimeCodes.delete(code);
      throw new UnauthorizedException('Code has expired');
    }
    this.oneTimeCodes.delete(code);

    return {
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
    };
  }

  async loginWithGoogle(googleUser: googleUser): Promise<loginToken> {
    if (!googleUser.email)
      throw new UnauthorizedException('จะพบอีเมลล์ที่เชื่อมกับ Google');

    const existingAccount = await this.accountService.findAccount({
      provider_providerAccountId: {
        provider: googleUser.provider,
        providerAccountId: googleUser.providerAccountId,
      },
    });

    let userRole: string;
    let userEmail: string;
    let userId: string;
    if (existingAccount) {
      userId = existingAccount.userId;
      userRole = existingAccount.user.role;
      userEmail = existingAccount.user.email;

      await this.userService.update(userId, {
        name: googleUser.name || existingAccount.user.name,
        profileImage: googleUser.picture || existingAccount.user.profileImage,
      });
    } else {
      const existingUserByEmail = await this.userService.findOne({
        email: googleUser.email,
      });

      if (existingUserByEmail) {
        userRole = existingUserByEmail.role;
        userId = existingUserByEmail.id;
        userEmail = existingUserByEmail.email;
      } else {
        const newUser = await this.userService.create({
          email: googleUser.email,
          name: googleUser.name,
          profileImage: googleUser.picture,
          role: 'student',
        });
        userId = newUser.id;
        userEmail = newUser.email;
        userRole = newUser.role;
      }

      await this.accountService.create({
        user: {
          connect: { id: userId },
        },
        provider: googleUser.provider,
        providerAccountId: googleUser.providerAccountId,
      });
    }

    const payload = {
      sub: userId,
      role: userRole,
      email: userEmail,
    };

    const accessToken = await this.jwt.signAsync(payload, { expiresIn: '7d' });
    const refreshToken = await this.jwt.signAsync(payload, {
      expiresIn: '30d',
    });

    return { accessToken, refreshToken };
  }

  async refreshAccessToken(refreshToken: string) {
    try {
      const payload: jwtPayload = await this.jwt.verifyAsync(refreshToken);

      const newAccessToken = await this.jwt.signAsync(
        { sub: payload.sub, role: payload.role, email: payload.email },
        { expiresIn: '7d' },
      );

      return newAccessToken;
    } catch (error) {
      throw new UnauthorizedException('Invalid refresh Token');
    }
  }

  getCookieOptions(type: 'access' | 'refresh') {
    const isProd = process.env.NODE_ENV === 'production';
    return {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax' as const,
      path: '/',
      maxAge: type === 'access' ? 1000 * 60 * 30 : 1000 * 60 * 60 * 24 * 30,
    };
  }

  async getToken(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: {
        id: userId,
      },
    });

    if (!user) {
      throw new NotFoundException('ไม่พบผู้ใช้');
    }

    const payload = {
      sub: user.id,
      role: user.role,
      email: user.email,
    };

    return await this.jwt.signAsync(payload);
  }
}
