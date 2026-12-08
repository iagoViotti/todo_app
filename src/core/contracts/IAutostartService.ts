export interface IAutostartService {
  enable(): Promise<void>
  disable(): Promise<void>
  isEnabled(): Promise<boolean>
}