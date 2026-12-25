import { Injectable, UnauthorizedException } from '@nestjs/common';
import { isSnowflakeId } from '../../common/snowflake';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { UsersService } from '../../users/users.service';
import { JwtPayload } from '../auth.service';
import { createJwtCookieExtractor } from './jwt-cookie.extractor';
import { resolveJwtSecret } from '../jwt-secret';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private readonly usersService: UsersService,
  ) {
    const cookieName = configService.get<string>(
      'JWT_COOKIE_NAME',
      'access_token',
    );

    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        ExtractJwt.fromAuthHeaderAsBearerToken(),
        createJwtCookieExtractor(cookieName),
      ]),
      ignoreExpiration: false,
      secretOrKey: resolveJwtSecret(configService),
    });
  }

  async validate(payload: JwtPayload) {
    // Sessions issued before the switch to Snowflake ids carry a uuid.
    if (!isSnowflakeId(payload.sub)) {
      throw new UnauthorizedException();
    }
    const user = await this.usersService.findEntityById(payload.sub);
    return user;
  }
}
