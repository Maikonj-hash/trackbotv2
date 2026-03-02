import { Controller, Get, Post, Body, Param } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Controller('users')
export class UserController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async getAllUsers() {
    return this.prisma.user.findMany();
  }

  @Get(':id')
  async getUser(@Param('id') id: string) {
    return this.prisma.user.findUnique({ where: { id } });
  }

  @Post()
  async createUser(@Body() data: { phone: string; name?: string }) {
    return this.prisma.user.create({ data });
  }
}
