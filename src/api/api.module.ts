import { Module } from '@nestjs/common';
import { UserController } from './user/user.controller';
import { InstanceController } from './instance/instance.controller';
import { WhatsappModule } from '../whatsapp/whatsapp.module';

@Module({
  imports: [WhatsappModule],
  controllers: [UserController, InstanceController],
})
export class ApiModule {}
