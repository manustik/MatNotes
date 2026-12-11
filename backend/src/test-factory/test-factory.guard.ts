import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Allows requests only when the X-E2E-Factory-Secret header matches
 * the configured E2E_FACTORY_SECRET env variable. If the env var is
 * not set, the endpoints are completely disabled (returns 403).
 *
 * This is the only safety layer separating production data from
 * the test factory. Keep the secret well-guarded.
 */
@Injectable()
export class TestFactoryGuard implements CanActivate {
  constructor(private readonly configService: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    // Hard stop in production unless explicitly opted in. Test fixtures must
    // never be reachable from a real deployment.
    if (
      process.env.NODE_ENV === 'production' &&
      process.env.ALLOW_TEST_FACTORY !== 'true'
    ) {
      throw new ForbiddenException('Test factory disabled in production');
    }

    const required = this.configService.get<string>('E2E_FACTORY_SECRET');
    if (!required) {
      throw new ForbiddenException('Test factory disabled');
    }

    const request = context.switchToHttp().getRequest();
    const provided = request.headers['x-e2e-factory-secret'];

    if (provided !== required) {
      throw new ForbiddenException('Invalid factory secret');
    }
    return true;
  }
}
