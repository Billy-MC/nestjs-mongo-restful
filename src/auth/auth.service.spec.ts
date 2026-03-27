import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { getModelToken } from '@nestjs/mongoose';
import { Test, type TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import { Types } from 'mongoose';
import { AuthService } from './auth.service';
import { User } from './schemas/user.schema';

const mockUserId = new Types.ObjectId();
const hashedPassword = bcrypt.hashSync('P@ssw0rd1', 10);

const mockUser = {
  _id: mockUserId,
  username: 'testuser',
  password: hashedPassword,
};

const mockUserModel = {
  findOne: jest.fn(),
  create: jest.fn(),
};

const mockJwtService = { sign: jest.fn().mockReturnValue('mock.jwt.token') };
const mockConfigService = { get: jest.fn().mockReturnValue('7d') };

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: getModelToken(User.name), useValue: mockUserModel },
        { provide: JwtService, useValue: mockJwtService },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    jest.clearAllMocks();
  });

  // ─── signUp ────────────────────────────────────────────────────────────────

  describe('signUp', () => {
    it('creates a new user successfully', async () => {
      mockUserModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });
      mockUserModel.create.mockResolvedValue(mockUser);

      await expect(
        service.signUp({ username: 'testuser', password: 'P@ssw0rd1' }),
      ).resolves.toBeUndefined();
    });

    it('throws ConflictException when username is taken', async () => {
      mockUserModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockUser),
      });

      await expect(
        service.signUp({ username: 'testuser', password: 'P@ssw0rd1' }),
      ).rejects.toThrow(ConflictException);
    });
  });

  // ─── signIn ────────────────────────────────────────────────────────────────

  describe('signIn', () => {
    it('returns accessToken on valid credentials', async () => {
      mockUserModel.findOne.mockReturnValue({
        select: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(mockUser),
        }),
      });

      const result = await service.signIn({
        username: 'testuser',
        password: 'P@ssw0rd1',
      });

      expect(result.accessToken).toBe('mock.jwt.token');
      expect(result.expiresIn).toBe('7d');
    });

    it('throws UnauthorizedException when user not found', async () => {
      mockUserModel.findOne.mockReturnValue({
        select: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(null),
        }),
      });

      await expect(
        service.signIn({ username: 'ghost', password: 'P@ssw0rd1' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException on wrong password', async () => {
      mockUserModel.findOne.mockReturnValue({
        select: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(mockUser),
        }),
      });

      await expect(
        service.signIn({ username: 'testuser', password: 'Wr0ngP@ss' }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });
});
