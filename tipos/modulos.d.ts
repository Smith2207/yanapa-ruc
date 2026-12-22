/* Módulos que Next resuelve en el build y que no traen sus propios tipos. */

// Marca un archivo como exclusivo del servidor: si algo del cliente lo importa, el build falla.
declare module 'server-only';
// El contrario: marca un módulo como exclusivo del cliente.
declare module 'client-only';
