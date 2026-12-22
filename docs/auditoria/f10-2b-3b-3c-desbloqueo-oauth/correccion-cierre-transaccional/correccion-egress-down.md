# Correccion egress down

EgressDown exige la misma exclusión, paridad de servicios, versión de candidata y drain-status antes de stop y rm del contenedor. Una ventana activa o un modo abierto bloquean la orden. Una reserva sin evidencia, incertidumbre, STOP, caída de PostgreSQL o exchanging bloquean la orden. No se borra el volumen de llaves. EgressUp, OpenAuthWindow, Up y Down comparten la barrera. Up puede arrancar PostgreSQL con --no-recreate para consultar el estado. Los arranques de PostgreSQL de respaldo y aprovisionamiento usan también --no-recreate.
