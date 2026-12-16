export type Role = "ADMIN" | "GESTOR" | "APOSTADOR";
export interface User {
  id_usuario: number;
  nombre: string;
  correo: string;
  perfil: Role;
  saldo_virtual: number | string;
  activo: boolean;
  opciones_menu?: string[];
}
export interface SportEvent {
  id_evento: number;
  deporte: string;
  competencia: string;
  equipo_local: string;
  equipo_visitante: string;
  fecha_inicio: string;
  cuota_local: number | string;
  cuota_empate: number | string;
  cuota_visitante: number | string;
  estado: string;
  marcador_local?: number;
  marcador_visitante?: number;
  resultado?: string;
}
export interface Bet {
  id_apuesta: number;
  id_usuario: number;
  tipo: string;
  monto: number | string;
  cuota_total: number | string;
  premio_potencial: number | string;
  estado: string;
  fecha_creacion: string;
}
export interface Detail {
  id_detalle: number;
  id_apuesta: number;
  id_evento: number;
  seleccion: string;
  cuota_fijada: number | string;
  estado: string;
}
export interface Selection {
  event: SportEvent;
  seleccion: "LOCAL" | "EMPATE" | "VISITANTE";
}
