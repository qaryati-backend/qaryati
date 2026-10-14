import { Body, Controller, Get, HttpCode, Post, Req } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { CreateUserDto, LoginDto } from './auth.dto';
import { Public, Roles } from './auth.metadata';
import type { AuthRequest } from './auth.guard';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('login')
  @HttpCode(200)
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  @Get('me')
  me(@Req() request: AuthRequest) {
    return request.user;
  }

  @Roles('ADMIN')
  @Post('users')
  createUser(@Body() dto: CreateUserDto, @Req() request: AuthRequest) {
    return this.auth.createUser(dto, request.user.id);
  }
}
