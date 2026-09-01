import { ExecutionContext, Injectable } from '@nestjs/common';
import { AuthGuard, IAuthModuleOptions } from '@nestjs/passport';

@Injectable()
export class GoogleAuthGurad extends AuthGuard('google') {
  getAuthenticateOptions(
    context: ExecutionContext,
  ): IAuthModuleOptions | undefined {
    const req = context.switchToHttp().getRequest();
    const rawCallBackUrl =
      typeof req.query.callBackUrl === 'string' ? req.query.callBackUrl : '/';
    const isValidReturnTo =
      rawCallBackUrl.startsWith('/') &&
      !rawCallBackUrl.startsWith('//') &&
      !rawCallBackUrl.startsWith('/\\');
    const callBackUrl = isValidReturnTo ? rawCallBackUrl : '/';

    const referer = req.headers.referer || req.headers.origin || '';
    let origin =
      process.env.FRONTEND_DOMAIN ||
      process.env.FRONTEND_DEV_URL ||
      'http://localhost:3000';

    if (referer && typeof referer === 'string') {
      try {
        origin = new URL(referer).origin;
      } catch (e) {}
    }

    const stateObj = { origin, returnTo: callBackUrl };
    const stateBase64 = Buffer.from(JSON.stringify(stateObj)).toString(
      'base64',
    );

    return {
      state: stateBase64,
    };
  }
}
