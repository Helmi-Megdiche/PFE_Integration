export class BridgeError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'BridgeError';
    this.statusCode = statusCode;
  }
}
