import { TodoApi } from '@shared/dtos'

declare global {
  interface Window {
    todoApi: TodoApi
  }
}