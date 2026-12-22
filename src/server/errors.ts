export class AppError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export const notFound = (what = "That record") => new AppError(404, "not_found", `${what} could not be found.`);
export const conflict = (message: string, details?: unknown) => new AppError(409, "conflict", message, details);
export const invalid = (message: string, details?: unknown) => new AppError(422, "invalid", message, details);
export const unavailable = () =>
  new AppError(503, "service_unavailable", "We could not reach the reservation system. Nothing was saved. Please try again.");
/** A slow write may still finish, so this never claims that nothing was saved. Every retry is safe. */
export const timedOut = (reading = false) =>
  new AppError(503, "service_unavailable", reading ? "We could not reach the reservation system. Please try again." : "We could not reach the reservation system, so we cannot confirm this was saved. Please try again.");
