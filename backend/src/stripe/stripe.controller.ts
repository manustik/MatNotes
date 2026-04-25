import {
  Controller,
  Post,
  Get,
  Body,
  Req,
  Res,
  UseGuards,
  HttpException,
  HttpStatus,
  Headers,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthGuard } from '../auth/auth.guard.js';
import { User } from '../auth/user.decorator.js';
import { StripeService } from './stripe.service.js';

@Controller('stripe')
export class StripeController {
  constructor(private readonly stripeService: StripeService) {}

  @Post('create-checkout')
  @UseGuards(AuthGuard)
  async createCheckout(
    @User() user: { id: string; email: string },
    @Body('returnUrl') returnUrl: string,
  ) {
    if (!returnUrl) {
      throw new HttpException('returnUrl is required', HttpStatus.BAD_REQUEST);
    }
    const url = await this.stripeService.createCheckoutSession(
      user.id,
      user.email,
      returnUrl,
    );
    return { url };
  }

  @Post('create-portal')
  @UseGuards(AuthGuard)
  async createPortal(
    @User() user: { id: string },
    @Body('returnUrl') returnUrl: string,
  ) {
    if (!returnUrl) {
      throw new HttpException('returnUrl is required', HttpStatus.BAD_REQUEST);
    }

    const status = await this.stripeService.getSubscriptionStatus(user.id);
    if (!status.stripeCustomerId) {
      throw new HttpException(
        'No Stripe customer found. Subscribe first.',
        HttpStatus.BAD_REQUEST,
      );
    }

    const url = await this.stripeService.createCustomerPortalSession(
      status.stripeCustomerId,
      returnUrl,
    );
    return { url };
  }

  @Post('webhook')
  async handleWebhook(
    @Req() req: Request & { rawBody?: Buffer },
    @Headers('stripe-signature') signature: string,
    @Res() res: Response,
  ) {
    try {
      const rawBody = req.rawBody ?? req.body;
      if (!rawBody || !signature) {
        res.status(400).json({ error: 'Missing body or signature' });
        return;
      }
      await this.stripeService.handleWebhook(
        Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(JSON.stringify(rawBody)),
        signature,
      );
      res.status(200).json({ received: true });
    } catch (err: any) {
      console.error('Webhook error:', err?.message);
      res.status(400).json({ error: 'Webhook error', message: err?.message });
    }
  }

  @Get('subscription')
  @UseGuards(AuthGuard)
  async getSubscription(@User() user: { id: string }) {
    const status = await this.stripeService.getSubscriptionStatus(user.id);
    return {
      tier: status.tier,
      expiresAt: status.expiresAt,
      aiUsesThisMonth: status.aiUsesThisMonth,
      aiLimit: status.aiLimit,
    };
  }
}
