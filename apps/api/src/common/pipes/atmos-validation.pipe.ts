import { HttpStatus, ValidationPipe, type ValidationError } from '@nestjs/common';
import { ATMOS_ERROR_CODES, type ProblemDetailFieldError } from '@atmos/shared';
import { AtmosException } from '../errors/atmos.exception';

const CONSTRAINT_CODE_MAP: Readonly<Record<string, string>> = {
  isNotEmpty: 'REQUIRED',
  isDefined: 'REQUIRED',
  isNumber: 'INVALID_TYPE',
  isInt: 'INVALID_TYPE',
  isString: 'INVALID_TYPE',
  isBoolean: 'INVALID_TYPE',
  isEmail: 'INVALID_EMAIL',
  isUUID: 'INVALID_UUID',
  isEnum: 'INVALID_ENUM',
  isIn: 'INVALID_ENUM',
  min: 'OUT_OF_RANGE',
  max: 'OUT_OF_RANGE',
  minLength: 'INVALID_LENGTH',
  maxLength: 'INVALID_LENGTH',
  length: 'INVALID_LENGTH',
  matches: 'INVALID_FORMAT',
  whitelistValidation: 'UNKNOWN_PROPERTY',
};

function flattenValidationErrors(
  errors: ValidationError[],
  parentPath = '',
): { fieldErrors: ProblemDetailFieldError[]; hasUnknownProperty: boolean } {
  const fieldErrors: ProblemDetailFieldError[] = [];
  let hasUnknownProperty = false;

  for (const error of errors) {
    const field = parentPath ? `${parentPath}.${error.property}` : error.property;

    if (error.constraints) {
      for (const [constraintKey, message] of Object.entries(error.constraints)) {
        if (constraintKey === 'whitelistValidation') {
          hasUnknownProperty = true;
        }
        fieldErrors.push({
          field,
          message,
          code: CONSTRAINT_CODE_MAP[constraintKey] ?? 'INVALID_VALUE',
        });
      }
    }

    if (error.children && error.children.length > 0) {
      const nested = flattenValidationErrors(error.children, field);
      fieldErrors.push(...nested.fieldErrors);
      if (nested.hasUnknownProperty) {
        hasUnknownProperty = true;
      }
    }
  }

  return { fieldErrors, hasUnknownProperty };
}

export function createAtmosValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    forbidUnknownValues: true,
    transform: true,
    stopAtFirstError: false,
    exceptionFactory: (errors: ValidationError[]) => {
      const { fieldErrors, hasUnknownProperty } = flattenValidationErrors(errors);

      if (hasUnknownProperty) {
        return new AtmosException({
          status: HttpStatus.BAD_REQUEST,
          code: ATMOS_ERROR_CODES.MALFORMED_REQUEST,
          title: 'Malformed request',
          detail: 'Request contains unknown or unsupported parameters.',
          errors: fieldErrors,
        });
      }

      return new AtmosException({
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        code: ATMOS_ERROR_CODES.VALIDATION_ERROR,
        title: 'Validation failed',
        detail: 'One or more request values are invalid.',
        errors: fieldErrors,
      });
    },
  });
}
