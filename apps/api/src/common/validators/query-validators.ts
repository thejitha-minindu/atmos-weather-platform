import {
  registerDecorator,
  type ValidationArguments,
  type ValidationOptions,
} from 'class-validator';

const STRICT_NUMBER_REGEX = /^[+-]?(?:\d+\.?\d*|\.\d+)$/;
const STRICT_INT_REGEX = /^[+-]?\d+$/;

export function parseStrictNumber(value: unknown): unknown {
  if (typeof value === 'number') return value;
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  if (!STRICT_NUMBER_REGEX.test(trimmed)) return Number.NaN;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

export function parseStrictInt(value: unknown): unknown {
  if (typeof value === 'number') return value;
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  if (!STRICT_INT_REGEX.test(trimmed)) return Number.NaN;
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) ? parsed : Number.NaN;
}

export function MaxDecimalPlaces(maxDecimals: number, validationOptions?: ValidationOptions) {
  return (object: object, propertyName: string) => {
    registerDecorator({
      name: 'maxDecimalPlaces',
      target: object.constructor,
      propertyName,
      constraints: [maxDecimals],
      options: {
        message: `${propertyName} must have at most ${maxDecimals} decimal places`,
        ...validationOptions,
      },
      validator: {
        validate(value: unknown, args: ValidationArguments) {
          if (typeof value !== 'number' || !Number.isFinite(value)) return false;
          const max = args.constraints[0] as number;
          const str = value.toString();
          if (str.includes('e') || str.includes('E')) return false;
          const [, fraction] = str.split('.');
          return !fraction || fraction.length <= max;
        },
      },
    });
  };
}

export function IsValidIanaTimezone(
  allowAuto = false,
  validationOptions?: ValidationOptions,
) {
  return (object: object, propertyName: string) => {
    registerDecorator({
      name: 'isValidIanaTimezone',
      target: object.constructor,
      propertyName,
      constraints: [allowAuto],
      options: {
        message: allowAuto
          ? `${propertyName} must be "auto" or a valid IANA time-zone name`
          : `${propertyName} must be a valid IANA time-zone name`,
        ...validationOptions,
      },
      validator: {
        validate(value: unknown, args: ValidationArguments) {
          if (typeof value !== 'string' || value.length === 0 || value.length > 64) {
            return false;
          }
          const permitsAuto = Boolean(args.constraints[0]);
          if (permitsAuto && value === 'auto') return true;
          try {
            Intl.DateTimeFormat(undefined, { timeZone: value });
            return true;
          } catch {
            return false;
          }
        },
      },
    });
  };
}
