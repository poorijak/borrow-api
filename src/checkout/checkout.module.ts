import { RequestModule } from '@/request/request.module';
import { Module } from '@nestjs/common';
import { CheckoutService } from './checkout.service';
import { CheckoutController } from './checkout.controller';
import { MyBagModule } from '@/my-bag/my-bag.module';
import { QueueModuel } from '@/queue/queue.module';

@Module({
  imports: [MyBagModule, QueueModuel, RequestModule],
  controllers: [CheckoutController],
  providers: [CheckoutService],
})
export class CheckoutModule {}
