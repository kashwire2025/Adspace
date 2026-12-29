-- A campaign can finish without any Adspace refund because ad spend is paid directly to the external ad platform.
ALTER TYPE public.order_status ADD VALUE IF NOT EXISTS 'settled';
