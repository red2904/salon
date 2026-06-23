--
-- PostgreSQL database dump
--

\restrict CySD6eaEsrWRjMLsbCuMdhTEm1ADwYhTQelMnRhzjImlgxBNSc4qHZttaGPgjh1

-- Dumped from database version 16.13 (Ubuntu 16.13-0ubuntu0.24.04.1)
-- Dumped by pg_dump version 16.13 (Ubuntu 16.13-0ubuntu0.24.04.1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: racepeaceday
--

-- *not* creating schema, since initdb creates it


ALTER SCHEMA public OWNER TO racepeaceday;

--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: racepeaceday
--

COMMENT ON SCHEMA public IS '';


--
-- Name: AppointmentStatus; Type: TYPE; Schema: public; Owner: racepeaceday
--

CREATE TYPE public."AppointmentStatus" AS ENUM (
    'UPCOMING',
    'COMPLETED',
    'CANCELLED'
);


ALTER TYPE public."AppointmentStatus" OWNER TO racepeaceday;

--
-- Name: Role; Type: TYPE; Schema: public; Owner: racepeaceday
--

CREATE TYPE public."Role" AS ENUM (
    'ADMIN',
    'MASTER',
    'CLIENT'
);


ALTER TYPE public."Role" OWNER TO racepeaceday;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: _prisma_migrations; Type: TABLE; Schema: public; Owner: racepeaceday
--

CREATE TABLE public._prisma_migrations (
    id character varying(36) NOT NULL,
    checksum character varying(64) NOT NULL,
    finished_at timestamp with time zone,
    migration_name character varying(255) NOT NULL,
    logs text,
    rolled_back_at timestamp with time zone,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    applied_steps_count integer DEFAULT 0 NOT NULL
);


ALTER TABLE public._prisma_migrations OWNER TO racepeaceday;

--
-- Name: appointments; Type: TABLE; Schema: public; Owner: racepeaceday
--

CREATE TABLE public.appointments (
    id uuid NOT NULL,
    client_user_id uuid NOT NULL,
    master_id uuid NOT NULL,
    service_id uuid NOT NULL,
    appointment_date date NOT NULL,
    start_time text NOT NULL,
    end_time text NOT NULL,
    status public."AppointmentStatus" NOT NULL,
    notes text,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.appointments OWNER TO racepeaceday;

--
-- Name: master_availability; Type: TABLE; Schema: public; Owner: racepeaceday
--

CREATE TABLE public.master_availability (
    id uuid NOT NULL,
    master_id uuid NOT NULL,
    available_date date NOT NULL,
    start_time text NOT NULL,
    end_time text NOT NULL,
    is_booked boolean DEFAULT false NOT NULL,
    appointment_id uuid,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.master_availability OWNER TO racepeaceday;

--
-- Name: master_services; Type: TABLE; Schema: public; Owner: racepeaceday
--

CREATE TABLE public.master_services (
    id uuid NOT NULL,
    master_id uuid NOT NULL,
    service_id uuid NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    duration_minutes integer NOT NULL
);


ALTER TABLE public.master_services OWNER TO racepeaceday;

--
-- Name: masters; Type: TABLE; Schema: public; Owner: racepeaceday
--

CREATE TABLE public.masters (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    name text NOT NULL,
    specialty text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.masters OWNER TO racepeaceday;

--
-- Name: pending_registrations; Type: TABLE; Schema: public; Owner: racepeaceday
--

CREATE TABLE public.pending_registrations (
    id uuid NOT NULL,
    email text NOT NULL,
    password_hash text NOT NULL,
    first_name text NOT NULL,
    last_name text NOT NULL,
    patronymic text,
    phone text,
    token text NOT NULL,
    expires_at timestamp(3) without time zone NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.pending_registrations OWNER TO racepeaceday;

--
-- Name: profiles; Type: TABLE; Schema: public; Owner: racepeaceday
--

CREATE TABLE public.profiles (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    first_name text NOT NULL,
    last_name text NOT NULL,
    patronymic text,
    full_name text NOT NULL,
    phone text,
    birth_date date,
    avatar_url text,
    telegram_chat_id text,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.profiles OWNER TO racepeaceday;

--
-- Name: refresh_tokens; Type: TABLE; Schema: public; Owner: racepeaceday
--

CREATE TABLE public.refresh_tokens (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    token_hash text NOT NULL,
    expires_at timestamp(3) without time zone NOT NULL,
    revoked_at timestamp(3) without time zone,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.refresh_tokens OWNER TO racepeaceday;

--
-- Name: salon_settings; Type: TABLE; Schema: public; Owner: racepeaceday
--

CREATE TABLE public.salon_settings (
    id uuid NOT NULL,
    name text NOT NULL,
    phone text,
    address text,
    email text,
    work_hours text,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.salon_settings OWNER TO racepeaceday;

--
-- Name: services; Type: TABLE; Schema: public; Owner: racepeaceday
--

CREATE TABLE public.services (
    id uuid NOT NULL,
    name text NOT NULL,
    category text NOT NULL,
    price integer NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.services OWNER TO racepeaceday;

--
-- Name: telegram_link_tokens; Type: TABLE; Schema: public; Owner: racepeaceday
--

CREATE TABLE public.telegram_link_tokens (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    token text NOT NULL,
    expires_at timestamp(3) without time zone NOT NULL,
    used boolean DEFAULT false NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.telegram_link_tokens OWNER TO racepeaceday;

--
-- Name: user_roles; Type: TABLE; Schema: public; Owner: racepeaceday
--

CREATE TABLE public.user_roles (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    role public."Role" NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.user_roles OWNER TO racepeaceday;

--
-- Name: users; Type: TABLE; Schema: public; Owner: racepeaceday
--

CREATE TABLE public.users (
    id uuid NOT NULL,
    email text NOT NULL,
    password_hash text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    email_verified_at timestamp(3) without time zone,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.users OWNER TO racepeaceday;

--
-- Data for Name: _prisma_migrations; Type: TABLE DATA; Schema: public; Owner: racepeaceday
--

COPY public._prisma_migrations (id, checksum, finished_at, migration_name, logs, rolled_back_at, started_at, applied_steps_count) FROM stdin;
dd2a8742-4455-49f1-8017-5159291b9ab0	f57424519e90d48c9a430d033b34bc5546231cd678aeccc5d0f6c904d18ffbae	2026-03-22 13:12:40.789466+00	20260319202113_salondev	\N	\N	2026-03-22 13:12:40.739345+00	1
827e15cb-c5d9-4ab7-bcad-eb825ddc38d3	afc56cfd7d5c4c8d9135ad70306dc98754c0e4258c9a258962ea278561bc5cbd	2026-03-22 13:12:40.800182+00	20260319204348_piski	\N	\N	2026-03-22 13:12:40.790468+00	1
bb27a9fd-e8a1-4932-badd-2156bf653fa3	d29e761ad0a7e264b9bdc56c43de2e5876f251c0bf7779c301577dae85a79622	2026-03-22 13:12:40.814695+00	20260319210449_pending_registration_email_confirm	\N	\N	2026-03-22 13:12:40.801079+00	1
551a125e-2863-4e66-ad9e-d6ad8a020d58	5ee934076ef544fddc92da56f88cf8df27eb8395baa03c0e9c7daa8e5f164915	2026-03-22 13:12:40.817969+00	20260320154236_master_service_duration	\N	\N	2026-03-22 13:12:40.815488+00	1
cea802c7-735d-49b3-8108-703eeac2150d	bf087b1c11f5255c5f02e8e41c34c470a36e8fcad66ddb5f7eb35f2718eba88b	\N	20260320190000_master_service_duration_refactor	A migration failed to apply. New migrations cannot be applied before the error is recovered from. Read more about how to resolve migration issues in a production database: https://pris.ly/d/migrate-resolve\n\nMigration name: 20260320190000_master_service_duration_refactor\n\nDatabase error code: 42703\n\nDatabase error:\nERROR: column s.duration_minutes does not exist\nHINT: Perhaps you meant to reference the column "ms.duration_minutes".\n\nPosition:\n[1m  0[0m\n[1m  1[0m ALTER TABLE "master_services" ADD COLUMN IF NOT EXISTS "duration_minutes" INTEGER;\n[1m  2[0m\n[1m  3[0m UPDATE "master_services" ms\n[1m  4[1;31m SET "duration_minutes" = s."duration_minutes"[0m\n\nDbError { severity: "ERROR", parsed_severity: Some(Error), code: SqlState(E42703), message: "column s.duration_minutes does not exist", detail: None, hint: Some("Perhaps you meant to reference the column \\"ms.duration_minutes\\"."), position: Some(Original(138)), where_: None, schema: None, table: None, column: None, datatype: None, constraint: None, file: Some("parse_relation.c"), line: Some(3729), routine: Some("errorMissingColumn") }\n\n   0: sql_schema_connector::apply_migration::apply_script\n           with migration_name="20260320190000_master_service_duration_refactor"\n             at schema-engine/connectors/sql-schema-connector/src/apply_migration.rs:113\n   1: schema_commands::commands::apply_migrations::Applying migration\n           with migration_name="20260320190000_master_service_duration_refactor"\n             at schema-engine/commands/src/commands/apply_migrations.rs:95\n   2: schema_core::state::ApplyMigrations\n             at schema-engine/core/src/state.rs:260	\N	2026-03-22 13:12:40.818778+00	0
\.


--
-- Data for Name: appointments; Type: TABLE DATA; Schema: public; Owner: racepeaceday
--

COPY public.appointments (id, client_user_id, master_id, service_id, appointment_date, start_time, end_time, status, notes, created_at, updated_at) FROM stdin;
6b8f37c5-8fdf-4a5a-8b6c-7bb588050577	701bd7d6-8169-40c3-b287-85c64d57b226	da022c99-8715-4fb1-9e99-4e6da8a26b94	1e787c36-e66e-4a9b-9e24-8ec1ce05b8e6	2026-03-23	10:00	11:00	CANCELLED	\N	2026-03-22 15:49:09.517	2026-04-06 20:44:05.243
\.


--
-- Data for Name: master_availability; Type: TABLE DATA; Schema: public; Owner: racepeaceday
--

COPY public.master_availability (id, master_id, available_date, start_time, end_time, is_booked, appointment_id, created_at, updated_at) FROM stdin;
e41b303b-ec66-4c8e-b611-2a95fb69341c	da022c99-8715-4fb1-9e99-4e6da8a26b94	2026-03-23	09:00	10:00	f	\N	2026-03-22 15:47:03.367	2026-03-22 15:47:03.367
5f91f17f-1b2a-4471-9a19-9c5c8b08134c	da022c99-8715-4fb1-9e99-4e6da8a26b94	2026-03-23	10:00	11:00	f	\N	2026-03-22 15:47:18.213	2026-04-06 20:44:05.251
\.


--
-- Data for Name: master_services; Type: TABLE DATA; Schema: public; Owner: racepeaceday
--

COPY public.master_services (id, master_id, service_id, created_at, duration_minutes) FROM stdin;
9e964deb-c61c-4297-ba7b-3ff5c3464521	da022c99-8715-4fb1-9e99-4e6da8a26b94	1e787c36-e66e-4a9b-9e24-8ec1ce05b8e6	2026-03-22 15:46:55.168	60
\.


--
-- Data for Name: masters; Type: TABLE DATA; Schema: public; Owner: racepeaceday
--

COPY public.masters (id, user_id, name, specialty, is_active, created_at, updated_at) FROM stdin;
da022c99-8715-4fb1-9e99-4e6da8a26b94	d9975972-e8d8-45fd-a86c-d9fb4f3e005a	Тест Илья Александрович	Мастер	t	2026-03-22 15:44:40.348	2026-03-22 15:44:40.348
\.


--
-- Data for Name: pending_registrations; Type: TABLE DATA; Schema: public; Owner: racepeaceday
--

COPY public.pending_registrations (id, email, password_hash, first_name, last_name, patronymic, phone, token, expires_at, created_at) FROM stdin;
41621331-aff1-41c3-a3fb-d86db55b28e0	red290403@gmail.com	$2b$10$khSFPgLl./Irdft3.5Evb.Hv6bn4tm7cOtwPykYmnSgalS.tJPRs2	Екатерина	Рябцева	Дмитриевна	+79133810051	62626de5305a2b74e08966203b3484981e727d2a5063fd76a828a5917932e2fb	2026-03-23 15:56:22.863	2026-03-22 15:56:22.864
\.


--
-- Data for Name: profiles; Type: TABLE DATA; Schema: public; Owner: racepeaceday
--

COPY public.profiles (id, user_id, first_name, last_name, patronymic, full_name, phone, birth_date, avatar_url, telegram_chat_id, created_at, updated_at) FROM stdin;
1dc6619e-c556-4957-a378-aab9260a18ed	d9975972-e8d8-45fd-a86c-d9fb4f3e005a	Илья	Тест	Александрович	Тест Илья Александрович	77771643236	2005-01-22	\N	\N	2026-03-22 13:25:33.974	2026-03-22 13:26:30.215
796a2382-ea33-4f32-b29b-1ca37dea4c12	701bd7d6-8169-40c3-b287-85c64d57b226	Илья	Покровский	Александрович	Покровский Илья Александрович	79955736645	2005-01-26	\N	1368731639	2026-03-22 13:14:09.184	2026-03-22 15:50:17.365
\.


--
-- Data for Name: refresh_tokens; Type: TABLE DATA; Schema: public; Owner: racepeaceday
--

COPY public.refresh_tokens (id, user_id, token_hash, expires_at, revoked_at, created_at) FROM stdin;
aebb16ee-b9ac-4ec8-950f-af2c8c87a80b	701bd7d6-8169-40c3-b287-85c64d57b226	84b14b74cd942b91349f30b0092a959162b9fc37293630b59a57552b97572a3b	2026-03-29 13:14:16.555	2026-03-22 13:17:15.844	2026-03-22 13:14:16.556
80d3db21-24cf-42b1-a54f-0b736e854107	d9975972-e8d8-45fd-a86c-d9fb4f3e005a	78ae680f19626b37ff720372b38a0da35ef1ce4b527d74f08f10d3ac4b6d462b	2026-03-29 13:25:53.916	2026-03-22 13:26:33.291	2026-03-22 13:25:53.917
ecff08a8-d5ec-4862-899d-3d09a28a9834	701bd7d6-8169-40c3-b287-85c64d57b226	ac863b826f79338404b6ece902e29ed6878d00d837b7be4a409b97c9b6c8d1bd	2026-03-29 13:17:23.821	2026-03-22 13:37:22.304	2026-03-22 13:17:23.822
dced4ea0-4d8c-40f6-aa7e-f7f3bc492784	701bd7d6-8169-40c3-b287-85c64d57b226	c75f515ddf2775e726daf29185ec0a5f200e809a097ff13c0f87bd48b3f89249	2026-03-29 13:37:22.308	2026-03-22 15:41:58.901	2026-03-22 13:37:22.309
6ae9b158-c22a-483f-94ef-030e91c8b1ea	701bd7d6-8169-40c3-b287-85c64d57b226	de0505a06a792f9f4f1bb10f83c50c50aba6c31b2bb43e5978243abecf2470f0	2026-03-29 15:41:58.908	2026-03-22 15:41:59.042	2026-03-22 15:41:58.909
9f3864cf-781e-43f7-b68a-54a66abb86b5	701bd7d6-8169-40c3-b287-85c64d57b226	b6e417604524e8492a8df59f99f02693dd0ad27a07374d33f03eb1a16d3eb016	2026-03-29 15:41:59.045	2026-03-22 15:44:44.042	2026-03-22 15:41:59.046
89be024e-febc-4af9-88ed-c8d8692e5582	d9975972-e8d8-45fd-a86c-d9fb4f3e005a	37d77faf991e8d09b6fcee70138852e4b0d7ff8f0e6625249068efae0d566b3f	2026-03-29 15:44:53.915	2026-03-22 15:45:02.297	2026-03-22 15:44:53.916
f6a5ca2a-afff-45f9-81d8-50e254445559	701bd7d6-8169-40c3-b287-85c64d57b226	fad44182aacf360bfccf45710555c3872bed04071caeb9ebd15b91dab7a22353	2026-03-29 15:45:10.107	2026-03-22 15:46:44.434	2026-03-22 15:45:10.108
d508a197-2c91-4969-85ee-80810035d77d	d9975972-e8d8-45fd-a86c-d9fb4f3e005a	4d12cca97d966648efaa16d713d228cc466cb11c935b8c9fb0f74e359eaaee7a	2026-03-29 15:46:51.219	2026-03-22 15:48:12.937	2026-03-22 15:46:51.22
90586502-6a03-4465-8088-5cac4b9c6b27	d9975972-e8d8-45fd-a86c-d9fb4f3e005a	12ccfc024e77f7f835e2e427abf872efc100eca87ee29ae5033afe92fd0bfc28	2026-03-29 15:48:19.427	2026-03-22 15:48:22.693	2026-03-22 15:48:19.428
01e5af0b-228e-4dcd-98f0-3c5d1e4823e9	701bd7d6-8169-40c3-b287-85c64d57b226	468471801e47b51b22d538e284b8f7c2dd405ed3b42b608936a1731b8444f31d	2026-03-29 15:48:29.162	2026-03-22 16:06:10.579	2026-03-22 15:48:29.163
59e3d923-5d36-4bb4-919b-164cdf45881a	701bd7d6-8169-40c3-b287-85c64d57b226	13175911b1c482683c357eb6ae4664061c871ab79ec17b12c86d447618b6b4e3	2026-03-29 16:06:10.585	2026-03-22 17:42:55.578	2026-03-22 16:06:10.585
5bc24fed-34a1-477f-93d0-ff3887eba985	701bd7d6-8169-40c3-b287-85c64d57b226	5a8ee994ab621f96131663d02355384bffbc54e097f8bd90f40601a4833a5eed	2026-03-29 17:42:55.584	2026-03-22 17:42:55.944	2026-03-22 17:42:55.585
2c9a0c4c-b644-4e1a-86bb-aa6411134682	701bd7d6-8169-40c3-b287-85c64d57b226	396eb6090328a1ea4f84c6f5c9ff894e9bcb667ae178a504b60cbfc2fa265be1	2026-03-29 15:47:38.266	2026-03-22 20:38:56.007	2026-03-22 15:47:38.267
346cc24f-bb3f-40b7-b333-84c33d40b25f	701bd7d6-8169-40c3-b287-85c64d57b226	b436c5896dfc4c50016140f631a21fa372fa7eb107f651c908915db240015468	2026-03-29 20:38:56.017	\N	2026-03-22 20:38:56.018
874303ad-0b70-471d-9e4d-f7d468a2703d	701bd7d6-8169-40c3-b287-85c64d57b226	5a8ee994ab621f96131663d02355384bffbc54e097f8bd90f40601a4833a5eed	2026-03-29 17:42:55.948	2026-03-24 17:44:41.097	2026-03-22 17:42:55.949
81a26f0f-1ef4-42ef-a65b-ecfbde64edf3	701bd7d6-8169-40c3-b287-85c64d57b226	e8af96b90e57805167d81adb9a9b832d1afd9b1a0fd12150de2ed000de1022e4	2026-03-31 17:44:41.103	2026-03-24 17:44:42.817	2026-03-24 17:44:41.103
05c0fede-f487-4359-8eb4-112e77a35f00	701bd7d6-8169-40c3-b287-85c64d57b226	2997183389095f79ec55e7ee635076e222e3589bdec875c4a45312a4f7ab39b8	2026-03-31 17:44:42.82	2026-03-24 18:07:28.902	2026-03-24 17:44:42.821
b3a0af2d-be76-4688-8374-361302d72032	701bd7d6-8169-40c3-b287-85c64d57b226	aa926a38b05154041d6aae5172fc346e17145e753bfe7f58d78e7dabe44f5bd6	2026-03-31 18:07:28.907	2026-03-24 18:26:21.955	2026-03-24 18:07:28.908
d1e46019-ae59-454f-b78b-4bd5d7bce523	701bd7d6-8169-40c3-b287-85c64d57b226	491d0db894d5acb8e16a9ef6f004e65068b43514e6bc18eae0b3c9c1b79250d4	2026-03-31 18:26:21.961	2026-03-24 20:27:34.543	2026-03-24 18:26:21.962
ab157ccc-b36c-4e3e-8d44-d9646b6a113c	701bd7d6-8169-40c3-b287-85c64d57b226	4cdd9a3d0c535697f57aea39c209dc0b7cce11ccb5e0ad21d6474ffae9067fea	2026-03-31 20:27:34.548	2026-03-24 21:38:32.149	2026-03-24 20:27:34.548
89148ec3-633b-4060-bc67-fdbc7c9c89be	701bd7d6-8169-40c3-b287-85c64d57b226	2b6e8860fc6bc5bad20c361594b8c065c25c265bdcfc6afb75ff534817b0a5fa	2026-03-31 21:38:32.155	2026-03-25 08:41:44.554	2026-03-24 21:38:32.156
6b61057c-5ccc-44c6-9b48-e6920b2dcbf6	701bd7d6-8169-40c3-b287-85c64d57b226	a8b5527680f708d1fbdf9998697101b2bb34577a227618b1d4fbc7ca0674430e	2026-04-01 08:41:44.559	2026-03-25 15:52:49.45	2026-03-25 08:41:44.56
a1611727-d511-49eb-b4d0-594d54672a7f	701bd7d6-8169-40c3-b287-85c64d57b226	b4ad00acac7536475b94f74d3d2602fe0c3c370512f6ed06955b5896a6c16ae9	2026-04-01 15:52:49.453	2026-03-25 16:17:28.26	2026-03-25 15:52:49.454
3cacebe6-9af4-442b-8074-862812d6de92	701bd7d6-8169-40c3-b287-85c64d57b226	bf7ba6da71d57b60abc9fe92c9e39cf301cbc0d43cfb8a8d607ad3e7baa3f2b8	2026-04-01 16:17:28.264	2026-03-25 17:49:55.855	2026-03-25 16:17:28.264
b6052240-2f11-4323-8a89-f47eae7514a8	701bd7d6-8169-40c3-b287-85c64d57b226	a8bdb31d0b78254fc3a85355b3134136c3a4d8be9bc0a6bf2f7f76d7b1e51df2	2026-04-01 17:49:55.859	2026-03-25 20:12:01.956	2026-03-25 17:49:55.86
06598faf-9b92-49c5-b4c0-62db073356f3	701bd7d6-8169-40c3-b287-85c64d57b226	ff6efb3da7bc3150e662bd1b2e185cff9eb5bd92b39d73431fac3835290c2425	2026-04-01 20:12:01.959	2026-03-25 20:57:55.328	2026-03-25 20:12:01.96
48e93918-055c-421a-a81e-3c2cbdb563ca	701bd7d6-8169-40c3-b287-85c64d57b226	98e2d1916b5cee1a6c216a43bd778087d1808512b055543149c51db92b183ab6	2026-04-01 20:57:55.332	2026-03-27 10:25:27.935	2026-03-25 20:57:55.332
7c59ed48-5e03-4a6f-bff8-b967821513ff	701bd7d6-8169-40c3-b287-85c64d57b226	07e1266526dce90cce93cd289cfa9ebdf0d8049e58f2965cca6a8dead32cacd5	2026-04-03 10:25:27.94	2026-03-31 01:28:17.718	2026-03-27 10:25:27.941
ab45d63f-5f92-4f71-a544-b30cb608a14c	701bd7d6-8169-40c3-b287-85c64d57b226	3ac5afdad5d1ef6ef06565d998cefb8240151f28e5f2c979993bc3986f07731d	2026-04-07 01:28:17.725	2026-04-06 20:43:38.924	2026-03-31 01:28:17.726
d89e97b8-e553-46b5-b127-99bcb4c397de	701bd7d6-8169-40c3-b287-85c64d57b226	db8cb0f691973d249e9ee25b7382ed81d46d297ec05b9f5842888e5706c1384c	2026-04-13 20:43:38.953	2026-04-06 20:59:37.286	2026-04-06 20:43:38.955
6be60f29-f487-47fd-b875-fc84dcab8a07	701bd7d6-8169-40c3-b287-85c64d57b226	aa146dcb3eb62a0b6b8311427e4ff4999e993b616a7dda1db93058876b704f55	2026-04-13 20:59:37.29	2026-04-06 21:14:58.205	2026-04-06 20:59:37.29
d40a95d8-8f9a-4357-b91a-7fcf6a4f5808	701bd7d6-8169-40c3-b287-85c64d57b226	e2601e3c5ad9ae7ccb05c68e653f71cc231ce840f45d2542f493ee1392840e56	2026-04-13 21:14:58.209	2026-04-07 09:07:09.94	2026-04-06 21:14:58.21
55c7c796-dece-4710-b04c-19db740452b2	701bd7d6-8169-40c3-b287-85c64d57b226	fa6e2ae341a5bec77bf64245d410195e0f1b822ae51fdf9d9b2d65ea8a237b8e	2026-04-14 09:07:09.945	\N	2026-04-07 09:07:09.946
\.


--
-- Data for Name: salon_settings; Type: TABLE DATA; Schema: public; Owner: racepeaceday
--

COPY public.salon_settings (id, name, phone, address, email, work_hours, created_at, updated_at) FROM stdin;
7bf7bdb4-1edf-4ac0-acb7-358d94c65d7d	Порядок	+7 (995) 534 66-45	г. Новосибирск, ул. Блюхера 32/1	info@rpdx.ru	09:00 – 21:00	2026-03-22 13:13:26.095	2026-03-22 13:18:48.471
\.


--
-- Data for Name: services; Type: TABLE DATA; Schema: public; Owner: racepeaceday
--

COPY public.services (id, name, category, price, is_active, created_at, updated_at) FROM stdin;
0c8afeb2-9e5b-4777-8507-d0c0101bd03a	Стрижка Мужская	Стрижка	1000	t	2026-03-22 15:45:29.885	2026-03-22 15:45:29.885
7f33555a-78a2-4264-8e36-f97bfd8aa0e9	Стрижка Женская	Стрижка	1200	t	2026-03-22 15:45:41.359	2026-03-22 15:45:41.359
1e787c36-e66e-4a9b-9e24-8ec1ce05b8e6	Наращивание ногтей	Маникюр	800	t	2026-03-22 15:46:03.212	2026-03-22 15:46:03.212
\.


--
-- Data for Name: telegram_link_tokens; Type: TABLE DATA; Schema: public; Owner: racepeaceday
--

COPY public.telegram_link_tokens (id, user_id, token, expires_at, used, created_at) FROM stdin;
297e7a35-4865-4c30-b40d-410631a08231	701bd7d6-8169-40c3-b287-85c64d57b226	b2fa20aa-7dec-4d74-a3ad-4e333bacae38	2026-03-22 16:05:12.067	t	2026-03-22 15:50:12.068
\.


--
-- Data for Name: user_roles; Type: TABLE DATA; Schema: public; Owner: racepeaceday
--

COPY public.user_roles (id, user_id, role, created_at) FROM stdin;
df396ade-a371-4587-8d64-0905451ed534	701bd7d6-8169-40c3-b287-85c64d57b226	ADMIN	2026-03-22 13:14:09.184
9f3ed0f1-9c12-410a-a220-162a87a66920	d9975972-e8d8-45fd-a86c-d9fb4f3e005a	CLIENT	2026-03-22 13:25:33.974
0f2be1a0-1999-427f-bc59-513cc306dbc9	d9975972-e8d8-45fd-a86c-d9fb4f3e005a	MASTER	2026-03-22 15:44:40.351
\.


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: racepeaceday
--

COPY public.users (id, email, password_hash, is_active, email_verified_at, created_at, updated_at) FROM stdin;
701bd7d6-8169-40c3-b287-85c64d57b226	racepeacedaykin@gmail.com	$2b$10$mLeNb/4KYPUvX43Pjm6oJuSNPqn/szj0pJkZmQVGcfaxVGygFpZgK	t	2026-03-22 13:14:09.182	2026-03-22 13:14:09.184	2026-03-22 13:14:09.184
d9975972-e8d8-45fd-a86c-d9fb4f3e005a	ebountych@gmail.com	$2b$10$In2a3hrjf9GmUJEIIII0KOoimaYOabBEYvORPtFr3F4yfdokOYVmO	t	2026-03-22 13:25:33.973	2026-03-22 13:25:33.974	2026-03-22 13:25:33.974
\.


--
-- Name: _prisma_migrations _prisma_migrations_pkey; Type: CONSTRAINT; Schema: public; Owner: racepeaceday
--

ALTER TABLE ONLY public._prisma_migrations
    ADD CONSTRAINT _prisma_migrations_pkey PRIMARY KEY (id);


--
-- Name: appointments appointments_pkey; Type: CONSTRAINT; Schema: public; Owner: racepeaceday
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT appointments_pkey PRIMARY KEY (id);


--
-- Name: master_availability master_availability_pkey; Type: CONSTRAINT; Schema: public; Owner: racepeaceday
--

ALTER TABLE ONLY public.master_availability
    ADD CONSTRAINT master_availability_pkey PRIMARY KEY (id);


--
-- Name: master_services master_services_pkey; Type: CONSTRAINT; Schema: public; Owner: racepeaceday
--

ALTER TABLE ONLY public.master_services
    ADD CONSTRAINT master_services_pkey PRIMARY KEY (id);


--
-- Name: masters masters_pkey; Type: CONSTRAINT; Schema: public; Owner: racepeaceday
--

ALTER TABLE ONLY public.masters
    ADD CONSTRAINT masters_pkey PRIMARY KEY (id);


--
-- Name: pending_registrations pending_registrations_pkey; Type: CONSTRAINT; Schema: public; Owner: racepeaceday
--

ALTER TABLE ONLY public.pending_registrations
    ADD CONSTRAINT pending_registrations_pkey PRIMARY KEY (id);


--
-- Name: profiles profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: racepeaceday
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);


--
-- Name: refresh_tokens refresh_tokens_pkey; Type: CONSTRAINT; Schema: public; Owner: racepeaceday
--

ALTER TABLE ONLY public.refresh_tokens
    ADD CONSTRAINT refresh_tokens_pkey PRIMARY KEY (id);


--
-- Name: salon_settings salon_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: racepeaceday
--

ALTER TABLE ONLY public.salon_settings
    ADD CONSTRAINT salon_settings_pkey PRIMARY KEY (id);


--
-- Name: services services_pkey; Type: CONSTRAINT; Schema: public; Owner: racepeaceday
--

ALTER TABLE ONLY public.services
    ADD CONSTRAINT services_pkey PRIMARY KEY (id);


--
-- Name: telegram_link_tokens telegram_link_tokens_pkey; Type: CONSTRAINT; Schema: public; Owner: racepeaceday
--

ALTER TABLE ONLY public.telegram_link_tokens
    ADD CONSTRAINT telegram_link_tokens_pkey PRIMARY KEY (id);


--
-- Name: user_roles user_roles_pkey; Type: CONSTRAINT; Schema: public; Owner: racepeaceday
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_pkey PRIMARY KEY (id);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: racepeaceday
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: master_availability_appointment_id_key; Type: INDEX; Schema: public; Owner: racepeaceday
--

CREATE UNIQUE INDEX master_availability_appointment_id_key ON public.master_availability USING btree (appointment_id);


--
-- Name: master_availability_master_id_available_date_start_time_key; Type: INDEX; Schema: public; Owner: racepeaceday
--

CREATE UNIQUE INDEX master_availability_master_id_available_date_start_time_key ON public.master_availability USING btree (master_id, available_date, start_time);


--
-- Name: master_services_master_id_service_id_key; Type: INDEX; Schema: public; Owner: racepeaceday
--

CREATE UNIQUE INDEX master_services_master_id_service_id_key ON public.master_services USING btree (master_id, service_id);


--
-- Name: masters_user_id_key; Type: INDEX; Schema: public; Owner: racepeaceday
--

CREATE UNIQUE INDEX masters_user_id_key ON public.masters USING btree (user_id);


--
-- Name: pending_registrations_email_key; Type: INDEX; Schema: public; Owner: racepeaceday
--

CREATE UNIQUE INDEX pending_registrations_email_key ON public.pending_registrations USING btree (email);


--
-- Name: pending_registrations_token_key; Type: INDEX; Schema: public; Owner: racepeaceday
--

CREATE UNIQUE INDEX pending_registrations_token_key ON public.pending_registrations USING btree (token);


--
-- Name: profiles_user_id_key; Type: INDEX; Schema: public; Owner: racepeaceday
--

CREATE UNIQUE INDEX profiles_user_id_key ON public.profiles USING btree (user_id);


--
-- Name: telegram_link_tokens_token_key; Type: INDEX; Schema: public; Owner: racepeaceday
--

CREATE UNIQUE INDEX telegram_link_tokens_token_key ON public.telegram_link_tokens USING btree (token);


--
-- Name: user_roles_user_id_role_key; Type: INDEX; Schema: public; Owner: racepeaceday
--

CREATE UNIQUE INDEX user_roles_user_id_role_key ON public.user_roles USING btree (user_id, role);


--
-- Name: users_email_key; Type: INDEX; Schema: public; Owner: racepeaceday
--

CREATE UNIQUE INDEX users_email_key ON public.users USING btree (email);


--
-- Name: appointments appointments_client_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: racepeaceday
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT appointments_client_user_id_fkey FOREIGN KEY (client_user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: appointments appointments_master_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: racepeaceday
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT appointments_master_id_fkey FOREIGN KEY (master_id) REFERENCES public.masters(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: appointments appointments_service_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: racepeaceday
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT appointments_service_id_fkey FOREIGN KEY (service_id) REFERENCES public.services(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: master_availability master_availability_appointment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: racepeaceday
--

ALTER TABLE ONLY public.master_availability
    ADD CONSTRAINT master_availability_appointment_id_fkey FOREIGN KEY (appointment_id) REFERENCES public.appointments(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: master_availability master_availability_master_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: racepeaceday
--

ALTER TABLE ONLY public.master_availability
    ADD CONSTRAINT master_availability_master_id_fkey FOREIGN KEY (master_id) REFERENCES public.masters(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: master_services master_services_master_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: racepeaceday
--

ALTER TABLE ONLY public.master_services
    ADD CONSTRAINT master_services_master_id_fkey FOREIGN KEY (master_id) REFERENCES public.masters(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: master_services master_services_service_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: racepeaceday
--

ALTER TABLE ONLY public.master_services
    ADD CONSTRAINT master_services_service_id_fkey FOREIGN KEY (service_id) REFERENCES public.services(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: masters masters_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: racepeaceday
--

ALTER TABLE ONLY public.masters
    ADD CONSTRAINT masters_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: profiles profiles_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: racepeaceday
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: refresh_tokens refresh_tokens_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: racepeaceday
--

ALTER TABLE ONLY public.refresh_tokens
    ADD CONSTRAINT refresh_tokens_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: user_roles user_roles_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: racepeaceday
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: SCHEMA public; Type: ACL; Schema: -; Owner: racepeaceday
--

REVOKE USAGE ON SCHEMA public FROM PUBLIC;


--
-- PostgreSQL database dump complete
--

\unrestrict CySD6eaEsrWRjMLsbCuMdhTEm1ADwYhTQelMnRhzjImlgxBNSc4qHZttaGPgjh1

