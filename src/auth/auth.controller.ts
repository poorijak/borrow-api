import {
  Controller,
  Get,
  UseGuards,
  Request,
  Req,
  Res,
  UnauthorizedException,
  Post,
  Body,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { GoogleAuthGurad } from '../common/guards/google-auth.guard';
import type { Request as ExpressRequest, Response } from 'express';
import { AuthGuard } from '@nestjs/passport';
import { UserService } from 'src/user/user.service';
import { googleUser } from './types/auth';
import { type AuthUser, ROLES } from '@/types';
import { ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { BaseUserEntity } from 'src/user/entities/user.entity';
import { GetTokenDto } from './dto/get-token.dto';
import { GetTokenResponseEntity } from './entities/auth.entity';
import { Roles } from '@/common/decorators/role.decorator';
import { Role } from '@/admin/role.enum';
import { RoleGuard } from '@/common/guards/role.guard';

type GoogleRequest = ExpressRequest & {
  user: googleUser;
};

type ValidateUser = ExpressRequest & {
  user: AuthUser;
};

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly userService: UserService,
  ) {}

  @Get('google')
  @UseGuards(GoogleAuthGurad)
  async googleLogin(@Request() req: ExpressRequest, @Res() res: Response) {}

  @Get('google/callback')
  @UseGuards(GoogleAuthGurad)
  async googleCallback(@Req() req: GoogleRequest, @Res() res: Response) {
    const { accessToken, refreshToken } =
      await this.authService.loginWithGoogle(req.user);

    const code = this.authService.createOneTimeCode(accessToken, refreshToken);

    let targetOrigin =
      process.env.FRONTEND_DOMAIN ||
      process.env.FRONTEND_DEV_URL ||
      'http://localhost:3000';
    let savedCallbackUrl = '/';

    if (req.query.state && typeof req.query.state === 'string') {
      try {
        const decoded = JSON.parse(
          Buffer.from(req.query.state, 'base64').toString('utf-8'),
        );
        if (decoded.origin && typeof decoded.origin === 'string') {
          targetOrigin = decoded.origin;
        }
        if (decoded.returnTo && typeof decoded.returnTo === 'string') {
          savedCallbackUrl = decoded.returnTo;
        }
      } catch (e) {}
    }

    const targetUrl = `${targetOrigin}/api/auth/callback?code=${code}&return_to=${savedCallbackUrl}`;

    return res.redirect(targetUrl);
  }

  @Post('exchange')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['code'],
      properties: {
        code: { type: 'string', example: 'one-time-auth-code-123' },
      },
    },
  })
  @ApiResponse({ status: 200, description: 'Exchange one-time code for token' })
  exchange(@Body('code') code: string) {
    if (!code) {
      throw new UnauthorizedException('Code is required');
    }
    return this.authService.exchangeCode(code);
  }

  @Get('me')
  @UseGuards(AuthGuard('jwt'))
  @ApiResponse({
    status: 200,
    type: BaseUserEntity,
    description: 'Get current logged-in user profile',
  })
  getMe(@Req() req: ValidateUser) {
    return this.userService.findOne({
      id: req.user.userId,
    });
  }

  @Get('refresh')
  @ApiResponse({ status: 200, description: 'Refresh access token from cookie' })
  async refreshToken(
    @Req() req: ExpressRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const refreshToken: string = req.cookies?.refreshToken;

    if (!refreshToken) {
      throw new UnauthorizedException('No refresh Token');
    }

    const newAccessToken =
      await this.authService.refreshAccessToken(refreshToken);

    res.cookie(
      'accessToken',
      newAccessToken,
      this.authService.getCookieOptions('access'),
    );

    return { ok: true };
  }

  @Post('signout')
  @ApiResponse({ status: 200, description: 'Sign out and clear cookies' })
  signout(@Res({ passthrough: true }) res: Response) {
    const options = this.authService.getCookieOptions('access');

    res.clearCookie('accessToken', { ...options, maxAge: 0 });
    res.clearCookie('refreshToken', { ...options, maxAge: 0 });

    return { success: true };
  }

  @Roles(Role.ADMIN)
  @Post('token')
  @UseGuards(AuthGuard('jwt'), RoleGuard)
  @ApiOperation({ summary: 'Generate access token by userId (Dev/Test)' })
  @ApiResponse({
    status: 201,
    description: 'Access token generated successfully',
    type: GetTokenResponseEntity,
  })
  async getToken(@Body() dto: GetTokenDto): Promise<GetTokenResponseEntity> {
    const accessToken = await this.authService.getToken(dto.userId);
    return { accessToken };
  }
}
