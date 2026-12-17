--
-- PostgreSQL database dump
--

\restrict mV4e4icbRgjV6GjH4sgXx8JiEc54LPOhgZmYydKOetSCm5K0YFw23ATKt0ZuFpM

-- Dumped from database version 18.7 (1a43115)
-- Dumped by pg_dump version 18.7

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA IF NOT EXISTS public;


--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON SCHEMA public IS 'standard public schema';


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: apuestas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.apuestas (
    id_apuesta bigint NOT NULL,
    id_usuario bigint NOT NULL,
    tipo character varying(12) NOT NULL,
    monto numeric(14,2) NOT NULL,
    cuota_total numeric(16,4) NOT NULL,
    premio_potencial numeric(16,2) NOT NULL,
    estado character varying(15) DEFAULT 'BORRADOR'::character varying NOT NULL,
    fecha_creacion timestamp with time zone DEFAULT now() NOT NULL,
    fecha_liquidacion timestamp with time zone,
    CONSTRAINT apuestas_cuota_total_check CHECK ((cuota_total > (1)::numeric)),
    CONSTRAINT apuestas_estado_check CHECK (((estado)::text = ANY ((ARRAY['BORRADOR'::character varying, 'PENDIENTE'::character varying, 'GANADA'::character varying, 'PERDIDA'::character varying, 'ANULADA'::character varying])::text[]))),
    CONSTRAINT apuestas_monto_check CHECK ((monto > (0)::numeric)),
    CONSTRAINT apuestas_premio_potencial_check CHECK ((premio_potencial >= (0)::numeric)),
    CONSTRAINT apuestas_tipo_check CHECK (((tipo)::text = ANY ((ARRAY['SIMPLE'::character varying, 'COMBINADA'::character varying])::text[])))
);


--
-- Name: apuestas_id_apuesta_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.apuestas ALTER COLUMN id_apuesta ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.apuestas_id_apuesta_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: detalle_apuestas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.detalle_apuestas (
    id_detalle bigint NOT NULL,
    id_apuesta bigint NOT NULL,
    id_evento bigint NOT NULL,
    seleccion character varying(15) NOT NULL,
    cuota_fijada numeric(10,3) NOT NULL,
    estado character varying(15) DEFAULT 'PENDIENTE'::character varying NOT NULL,
    CONSTRAINT detalle_apuestas_cuota_fijada_check CHECK ((cuota_fijada > (1)::numeric)),
    CONSTRAINT detalle_apuestas_estado_check CHECK (((estado)::text = ANY ((ARRAY['PENDIENTE'::character varying, 'ACERTADA'::character varying, 'FALLADA'::character varying, 'ANULADA'::character varying])::text[]))),
    CONSTRAINT detalle_apuestas_seleccion_check CHECK (((seleccion)::text = ANY ((ARRAY['LOCAL'::character varying, 'EMPATE'::character varying, 'VISITANTE'::character varying])::text[])))
);


--
-- Name: detalle_apuestas_id_detalle_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.detalle_apuestas ALTER COLUMN id_detalle ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.detalle_apuestas_id_detalle_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: eventos_deportivos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.eventos_deportivos (
    id_evento bigint NOT NULL,
    deporte character varying(60) DEFAULT 'FUTBOL'::character varying NOT NULL,
    competencia character varying(120) NOT NULL,
    equipo_local character varying(120) NOT NULL,
    equipo_visitante character varying(120) NOT NULL,
    fecha_inicio timestamp with time zone NOT NULL,
    marcador_local integer,
    marcador_visitante integer,
    cuota_local numeric(10,3) NOT NULL,
    cuota_empate numeric(10,3) NOT NULL,
    cuota_visitante numeric(10,3) NOT NULL,
    resultado character varying(15),
    estado character varying(15) DEFAULT 'PROGRAMADO'::character varying NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT equipos_distintos CHECK (((equipo_local)::text <> (equipo_visitante)::text)),
    CONSTRAINT eventos_deportivos_cuota_empate_check CHECK ((cuota_empate > (1)::numeric)),
    CONSTRAINT eventos_deportivos_cuota_local_check CHECK ((cuota_local > (1)::numeric)),
    CONSTRAINT eventos_deportivos_cuota_visitante_check CHECK ((cuota_visitante > (1)::numeric)),
    CONSTRAINT eventos_deportivos_estado_check CHECK (((estado)::text = ANY ((ARRAY['PROGRAMADO'::character varying, 'EN_VIVO'::character varying, 'FINALIZADO'::character varying, 'CANCELADO'::character varying])::text[]))),
    CONSTRAINT eventos_deportivos_marcador_local_check CHECK ((marcador_local >= 0)),
    CONSTRAINT eventos_deportivos_marcador_visitante_check CHECK ((marcador_visitante >= 0)),
    CONSTRAINT eventos_deportivos_resultado_check CHECK (((resultado)::text = ANY ((ARRAY['LOCAL'::character varying, 'EMPATE'::character varying, 'VISITANTE'::character varying])::text[])))
);


--
-- Name: eventos_deportivos_id_evento_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.eventos_deportivos ALTER COLUMN id_evento ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.eventos_deportivos_id_evento_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: usuarios; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.usuarios (
    id_usuario bigint NOT NULL,
    nombre character varying(120) NOT NULL,
    correo character varying(180) NOT NULL,
    clave_hash text NOT NULL,
    perfil character varying(20) DEFAULT 'APOSTADOR'::character varying NOT NULL,
    opciones_menu jsonb DEFAULT '[]'::jsonb NOT NULL,
    saldo_virtual numeric(14,2) DEFAULT 1000.00 NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT usuarios_opciones_menu_check CHECK ((jsonb_typeof(opciones_menu) = 'array'::text)),
    CONSTRAINT usuarios_perfil_check CHECK (((perfil)::text = ANY ((ARRAY['ADMIN'::character varying, 'GESTOR'::character varying, 'APOSTADOR'::character varying])::text[]))),
    CONSTRAINT usuarios_saldo_virtual_check CHECK ((saldo_virtual >= (0)::numeric))
);


--
-- Name: usuarios_id_usuario_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.usuarios ALTER COLUMN id_usuario ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.usuarios_id_usuario_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: apuestas apuestas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.apuestas
    ADD CONSTRAINT apuestas_pkey PRIMARY KEY (id_apuesta);


--
-- Name: detalle_apuestas detalle_apuestas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.detalle_apuestas
    ADD CONSTRAINT detalle_apuestas_pkey PRIMARY KEY (id_detalle);


--
-- Name: eventos_deportivos eventos_deportivos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.eventos_deportivos
    ADD CONSTRAINT eventos_deportivos_pkey PRIMARY KEY (id_evento);


--
-- Name: detalle_apuestas uq_apuesta_evento; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.detalle_apuestas
    ADD CONSTRAINT uq_apuesta_evento UNIQUE (id_apuesta, id_evento);


--
-- Name: usuarios usuarios_correo_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.usuarios
    ADD CONSTRAINT usuarios_correo_key UNIQUE (correo);


--
-- Name: usuarios usuarios_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.usuarios
    ADD CONSTRAINT usuarios_pkey PRIMARY KEY (id_usuario);


--
-- Name: idx_apuestas_estado; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_apuestas_estado ON public.apuestas USING btree (estado);


--
-- Name: idx_apuestas_usuario_fecha; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_apuestas_usuario_fecha ON public.apuestas USING btree (id_usuario, fecha_creacion DESC);


--
-- Name: idx_detalles_evento; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_detalles_evento ON public.detalle_apuestas USING btree (id_evento);


--
-- Name: idx_eventos_estado_fecha; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_eventos_estado_fecha ON public.eventos_deportivos USING btree (estado, fecha_inicio);


--
-- Name: apuestas fk_apuesta_usuario; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.apuestas
    ADD CONSTRAINT fk_apuesta_usuario FOREIGN KEY (id_usuario) REFERENCES public.usuarios(id_usuario) ON DELETE RESTRICT;


--
-- Name: detalle_apuestas fk_detalle_apuesta; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.detalle_apuestas
    ADD CONSTRAINT fk_detalle_apuesta FOREIGN KEY (id_apuesta) REFERENCES public.apuestas(id_apuesta) ON DELETE CASCADE;


--
-- Name: detalle_apuestas fk_detalle_evento; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.detalle_apuestas
    ADD CONSTRAINT fk_detalle_evento FOREIGN KEY (id_evento) REFERENCES public.eventos_deportivos(id_evento) ON DELETE RESTRICT;


--
-- PostgreSQL database dump complete
--

\unrestrict mV4e4icbRgjV6GjH4sgXx8JiEc54LPOhgZmYydKOetSCm5K0YFw23ATKt0ZuFpM

