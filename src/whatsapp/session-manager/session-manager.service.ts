import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { BaileysProvider } from '../providers/baileys.provider';
import { IncomingMessage } from '../interfaces/message-provider.interface';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { EventsGateway } from '../../gateway/events/events.gateway';
import { forwardRef, Inject } from '@nestjs/common';

@Injectable()
export class SessionManagerService implements OnModuleInit {
  private readonly logger = new Logger(SessionManagerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly messageProvider: BaileysProvider,
    @InjectQueue('incoming_messages') private readonly incomingQueue: Queue,
    @Inject(forwardRef(() => EventsGateway))
    private readonly gateway: EventsGateway,
  ) {
    this.messageProvider.onMessage(this.handleIncomingMessage.bind(this));
    this.messageProvider.onConnectionStatus(
      this.handleConnectionStatus.bind(this),
    );
  }

  async onModuleInit() {
    this.logger.log('Buscando sessões pendentes no banco de dados...');
    const instances = await this.prisma.whatsappInstance.findMany();

    for (const instance of instances) {
      if (instance.status !== 'DISCONNECTED') {
        this.logger.log(
          `Tentando reconectar instância: ${instance.name} (${instance.id})`,
        );
        await this.startSession(instance.id);
      }
    }
  }

  async startSession(instanceId: string) {
    try {
      await this.messageProvider.connect(instanceId);
    } catch (error) {
      this.logger.error(`Erro ao iniciar sessão ${instanceId}`, error);
    }
  }

  async stopSession(instanceId: string) {
    await this.messageProvider.disconnect(instanceId);
  }

  async sendMessage(
    instanceId: string,
    to: string,
    content: string,
    media?: any,
  ) {
    return this.messageProvider.sendMessage(instanceId, to, content, media);
  }

  private async handleIncomingMessage(msg: IncomingMessage) {
    this.logger.log(
      `[NOVA MSG] Instância: ${msg.instanceId} | De: ${msg.sender} | Enfileirando...`,
    );
    await this.incomingQueue.add('receive', msg, { removeOnComplete: true });
  }

  private handleConnectionStatus(
    instanceId: string,
    status: string,
    qrCode?: string,
  ) {
    this.logger.log(`[STATUS SESSÃO] ${instanceId} - ${status}`);
    this.gateway.emit('session_status', { instanceId, status });

    if (qrCode) {
      this.logger.log(
        `[QR CODE DISPONÍVEL] Renderize o seguinte payload no Frontend para emparelhar: ${qrCode.substring(0, 30)}...`,
      );
      this.gateway.emit('qr_code', { instanceId, qrCode });
    }
  }
}
