export class HttpError extends Error {
  constructor(status, message, errors) {
    super(message)
    this.name = 'HttpError'
    this.status = status
    this.errors = errors || null
  }
}

export const badRequest = (message, errors) => new HttpError(400, message, errors)
export const unauthorized = (message = 'Please sign in to continue.') => new HttpError(401, message)
export const forbidden = (message = 'You do not have permission to do that.') => new HttpError(403, message)
export const notFound = (message = 'We could not find what you were looking for.') => new HttpError(404, message)
export const conflict = (message, errors) => new HttpError(409, message, errors)
