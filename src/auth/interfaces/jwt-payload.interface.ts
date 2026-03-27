export interface JwtPayload {
  sub: string; // user ObjectId
  username: string;
  iat?: number;
  exp?: number;
}
