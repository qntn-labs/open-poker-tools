import { OPTRequiredEnv, OPTOptionalEnv } from '.';

interface OPTEnv extends OPTRequiredEnv, OPTOptionalEnv {}

namespace NodeJS {
  interface ProcessEnv extends OPTEnv {}
}
