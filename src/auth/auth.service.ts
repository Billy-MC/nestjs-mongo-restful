import {
  ConflictException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcryptjs';
import { Model } from 'mongoose';
import type { AuthResponseDto } from './dto/auth-response.dto';
import type { AuthCredentialsDto } from './dto/auth-credentials.dto';
import type { JwtPayload } from './interfaces/jwt-payload.interface';
import { User, type UserDocument } from './schemas/user.schema';

const SALT_ROUNDS = 12;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async signUp(dto: AuthCredentialsDto): Promise<void> {
    const { username, password } = dto;

    const existing = await this.userModel.findOne({ username }).exec();
    if (existing) throw new ConflictException('Username already exists');

    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
    (await this.userModel.create({
      username,
      password: hashedPassword,
    })) as UserDocument;
    this.logger.log(`New user registered: ${username}`);
  }

  async signIn(dto: AuthCredentialsDto): Promise<AuthResponseDto> {
    const { username, password } = dto;

    // explicitly select password (excluded by default via schema)
    const user = await this.userModel
      .findOne({ username })
      .select('+password')
      .exec();

    if (!user || !(await bcrypt.compare(password, user.password))) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const payload: JwtPayload = {
      sub: String(user._id),
      username: user.username,
    };
    const accessToken = this.jwtService.sign(payload);
    const expiresIn = this.configService.get<string>('jwt.expiresIn') ?? '7d';

    return { accessToken, expiresIn };
  }
}
