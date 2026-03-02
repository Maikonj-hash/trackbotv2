import { Controller, Get, Post, Body } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { SessionManagerService } from '../../whatsapp/session-manager/session-manager.service';

@Controller('instances')
export class InstanceController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sessionManager: SessionManagerService,
  ) {}

  @Post()
  async createInstance(@Body() data: { name: string }) {
    const instance = await this.prisma.whatsappInstance.create({
      data: { name: data.name },
    });

    // Dispara criação da conexão, a Engine do Baileys subirá e disparará o QR via Socket
    await this.sessionManager.startSession(instance.id);
    return instance;
  }

  @Get()
  async getInstances() {
    return this.prisma.whatsappInstance.findMany();
  }
}
