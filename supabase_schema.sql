
CREATE TABLE public.administradores (
  id uuid NOT NULL,
  nombre text NOT NULL,
  CONSTRAINT administradores_pkey PRIMARY KEY (id),
  CONSTRAINT administradores_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id)
);
CREATE TABLE public.habitaciones (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  numero text NOT NULL UNIQUE,
  administrador_id uuid NOT NULL DEFAULT admin_por_defecto(),
  mapa_url text,
  mapa_voz text,
  CONSTRAINT habitaciones_pkey PRIMARY KEY (id),
  CONSTRAINT habitaciones_administrador_id_fkey FOREIGN KEY (administrador_id) REFERENCES public.administradores(id)
);
CREATE TABLE public.localizaciones (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  habitacion_id uuid NOT NULL,
  nombre text NOT NULL,
  descripcion_voz text,
  nfc_uid text UNIQUE,
  navilens_uid text UNIQUE,
  CONSTRAINT localizaciones_pkey PRIMARY KEY (id),
  CONSTRAINT localizaciones_habitacion_id_fkey FOREIGN KEY (habitacion_id) REFERENCES public.habitaciones(id)
);
CREATE TABLE public.huespedes (
  id uuid NOT NULL,
  consentimiento_en timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT huespedes_pkey PRIMARY KEY (id),
  CONSTRAINT huespedes_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id)
);
CREATE TABLE public.reservas (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  numero text NOT NULL UNIQUE,
  codigo_hash text NOT NULL,
  habitacion_id uuid NOT NULL,
  entrada date NOT NULL,
  salida date NOT NULL,
  estado USER-DEFINED NOT NULL DEFAULT 'confirmada'::estado_reserva,
  huesped_id uuid,
  email text,
  acceso_libre boolean NOT NULL DEFAULT false,
  CONSTRAINT reservas_pkey PRIMARY KEY (id),
  CONSTRAINT reservas_habitacion_id_fkey FOREIGN KEY (habitacion_id) REFERENCES public.habitaciones(id),
  CONSTRAINT reservas_huesped_id_fkey FOREIGN KEY (huesped_id) REFERENCES public.huespedes(id)
);
CREATE TABLE public.accesos_reserva (
  reserva_id uuid NOT NULL,
  auth_uid uuid NOT NULL,
  creado_en timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT accesos_reserva_pkey PRIMARY KEY (reserva_id, auth_uid),
  CONSTRAINT accesos_reserva_reserva_id_fkey FOREIGN KEY (reserva_id) REFERENCES public.reservas(id),
  CONSTRAINT accesos_reserva_auth_uid_fkey FOREIGN KEY (auth_uid) REFERENCES auth.users(id)
);
CREATE TABLE public.objetos (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  nombre text NOT NULL,
  reserva_id uuid,
  creado_en timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT objetos_pkey PRIMARY KEY (id),
  CONSTRAINT objetos_reserva_id_fkey FOREIGN KEY (reserva_id) REFERENCES public.reservas(id)
);
CREATE TABLE public.preferencias (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  reserva_id uuid NOT NULL,
  objeto_id uuid NOT NULL,
  localizacion_id uuid NOT NULL,
  estado USER-DEFINED NOT NULL DEFAULT 'sin_verificar'::estado_preferencia,
  localizacion_actual_id uuid,
  motivo text,
  actualizado_en timestamp with time zone NOT NULL DEFAULT now(),
  cambiado_por text CHECK (cambiado_por = ANY (ARRAY['huesped'::text, 'personal'::text])),
  aviso_admin boolean NOT NULL DEFAULT false,
  CONSTRAINT preferencias_pkey PRIMARY KEY (id),
  CONSTRAINT preferencias_objeto_id_fkey FOREIGN KEY (objeto_id) REFERENCES public.objetos(id),
  CONSTRAINT preferencias_localizacion_id_fkey FOREIGN KEY (localizacion_id) REFERENCES public.localizaciones(id),
  CONSTRAINT preferencias_localizacion_actual_id_fkey FOREIGN KEY (localizacion_actual_id) REFERENCES public.localizaciones(id),
  CONSTRAINT preferencias_reserva_id_fkey FOREIGN KEY (reserva_id) REFERENCES public.reservas(id)
);
CREATE TABLE public.objetos_ocultos (
  reserva_id uuid NOT NULL,
  objeto_id uuid NOT NULL,
  creado_en timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT objetos_ocultos_pkey PRIMARY KEY (reserva_id, objeto_id),
  CONSTRAINT objetos_ocultos_reserva_id_fkey FOREIGN KEY (reserva_id) REFERENCES public.reservas(id),
  CONSTRAINT objetos_ocultos_objeto_id_fkey FOREIGN KEY (objeto_id) REFERENCES public.objetos(id)
);