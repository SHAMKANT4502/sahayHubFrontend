export interface HealthResponse {
  status: string;
  service: string;
  db?: string;
}