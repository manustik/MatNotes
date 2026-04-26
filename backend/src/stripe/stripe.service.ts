import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';
import { SupabaseService } from '../supabase/supabase.service.js';

type StripeClient = InstanceType<typeof Stripe>;

@Injectable()
export class StripeService {
  private readonly logger = new Logger(StripeService.name);
  private stripe: StripeClient;
  private webhookSecret: string;
  private priceId: string;

  constructor(
    private configService: ConfigService,
    private supabaseService: SupabaseService,
  ) {
    this.stripe = new Stripe(
      this.configService.get<string>('STRIPE_SECRET_KEY')!,
    );
    this.webhookSecret = this.configService.get<string>('STRIPE_WEBHOOK_SECRET')!;
    this.priceId = this.configService.get<string>('STRIPE_PRICE_ID')!;
  }

  async createCheckoutSession(
    userId: string,
    email: string,
    returnUrl: string,
  ): Promise<string> {
    const session = await this.stripe.checkout.sessions.create({
      mode: 'subscription',
      customer_email: email,
      line_items: [{ price: this.priceId, quantity: 1 }],
      success_url: `${returnUrl}?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: returnUrl,
      metadata: { userId },
    });

    return session.url!;
  }

  async createCustomerPortalSession(
    customerId: string,
    returnUrl: string,
  ): Promise<string> {
    const session = await this.stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: returnUrl,
    });

    return session.url;
  }

  async handleWebhook(payload: Buffer, signature: string): Promise<void> {
    let event: ReturnType<StripeClient['webhooks']['constructEvent']>;

    try {
      event = this.stripe.webhooks.constructEvent(
        payload,
        signature,
        this.webhookSecret,
      );
    } catch (err) {
      this.logger.error(`Webhook signature verification failed: ${err}`);
      throw err;
    }

    const client = this.supabaseService.getClient();
    const obj = event.data.object as Record<string, any>;

    switch (event.type) {
      case 'checkout.session.completed': {
        const userId = obj.metadata?.userId as string | undefined;
        if (!userId) {
          this.logger.warn('checkout.session.completed without userId in metadata');
          break;
        }

        let expiresAt: string | null = null;
        try {
          if (obj.subscription) {
            const subscription = await this.stripe.subscriptions.retrieve(
              obj.subscription as string,
            );
            const periodEnd = (subscription as any).current_period_end;
            if (periodEnd && typeof periodEnd === 'number') {
              expiresAt = new Date(periodEnd * 1000).toISOString();
            }
          }
        } catch (e) {
          this.logger.warn(`Could not retrieve subscription: ${e}`);
        }

        const updateData: Record<string, any> = {
          subscription_tier: 'pro',
          stripe_customer_id: obj.customer as string,
          stripe_subscription_id: obj.subscription as string,
        };
        if (expiresAt) updateData.subscription_expires_at = expiresAt;

        const { error } = await client
          .from('profiles')
          .update(updateData)
          .eq('id', userId);

        if (error) {
          this.logger.error(`Failed to update profile on checkout: ${error.message}`);
        } else {
          this.logger.log(`User ${userId} upgraded to pro`);
        }
        break;
      }

      case 'customer.subscription.updated': {
        const periodEnd = (obj as any).current_period_end;
        const cancelAtPeriodEnd = (obj as any).cancel_at_period_end;
        const status = (obj as any).status;

        const updateFields: Record<string, any> = {};

        // Keep Pro active until period ends, even if cancelled
        if (status === 'active' || status === 'trialing') {
          updateFields.subscription_tier = 'pro';
        }

        if (periodEnd && typeof periodEnd === 'number') {
          updateFields.subscription_expires_at = new Date(periodEnd * 1000).toISOString();
        }

        const { error } = await client
          .from('profiles')
          .update(Object.keys(updateFields).length > 0 ? updateFields : { subscription_tier: 'pro' })
          .eq('stripe_subscription_id', obj.id as string);

        if (!error && cancelAtPeriodEnd) {
          this.logger.log(`Subscription ${obj.id} will cancel at period end`);
        }

        if (error) {
          this.logger.error(`Failed to update subscription: ${error.message}`);
        }
        break;
      }

      case 'customer.subscription.deleted': {
        const { error } = await client
          .from('profiles')
          .update({
            subscription_tier: 'free',
            stripe_subscription_id: null,
            subscription_expires_at: null,
          })
          .eq('stripe_subscription_id', obj.id as string);

        if (error) {
          this.logger.error(`Failed to downgrade subscription: ${error.message}`);
        } else {
          this.logger.log(`Subscription ${obj.id} cancelled`);
        }
        break;
      }

      case 'invoice.payment_succeeded': {
        const customerId = obj.customer as string;

        const { error } = await client
          .from('profiles')
          .update({ ai_uses_this_month: 0 })
          .eq('stripe_customer_id', customerId);

        if (error) {
          this.logger.error(`Failed to reset AI uses: ${error.message}`);
        }
        break;
      }

      case 'charge.refunded': {
        const customerId = obj.customer as string;
        if (customerId) {
          // Cancel the subscription in Stripe
          try {
            const subscriptions = await this.stripe.subscriptions.list({ customer: customerId, status: 'active' });
            for (const sub of subscriptions.data) {
              await this.stripe.subscriptions.cancel(sub.id);
              this.logger.log(`Cancelled subscription ${sub.id} due to refund`);
            }
          } catch (e) {
            this.logger.warn(`Could not cancel subscriptions for ${customerId}: ${e}`);
          }

          const { error } = await client
            .from('profiles')
            .update({
              subscription_tier: 'free',
              stripe_subscription_id: null,
              subscription_expires_at: null,
            })
            .eq('stripe_customer_id', customerId);

          if (error) {
            this.logger.error(`Failed to downgrade on refund: ${error.message}`);
          } else {
            this.logger.log(`User with customer ${customerId} downgraded to free (refund)`);
          }
        }
        break;
      }

      default:
        this.logger.debug(`Unhandled event type: ${event.type}`);
    }
  }

  async getSubscriptionStatus(userId: string) {
    const client = this.supabaseService.getClient();
    const { data, error } = await client
      .from('profiles')
      .select(
        'subscription_tier, subscription_expires_at, ai_uses_this_month, stripe_customer_id',
      )
      .eq('id', userId)
      .single();

    if (error || !data) {
      return {
        tier: 'free',
        expiresAt: null,
        aiUsesThisMonth: 0,
        aiLimit: 1,
      };
    }

    const tier = data.subscription_tier || 'free';
    return {
      tier,
      expiresAt: data.subscription_expires_at,
      aiUsesThisMonth: data.ai_uses_this_month || 0,
      aiLimit: tier === 'pro' ? null : 1,
      stripeCustomerId: data.stripe_customer_id,
    };
  }
}
