import {
  pathForPendingFlow as pending,
  pathForFlow as flow,
  pathForReauthentication as reauthentication,
} from '@/allauth/flows'
import { designPath } from './navigation'
const mapped = (path) => (path ? designPath(path) : null)
export const pathForPendingFlow = (auth) => mapped(pending(auth))
export const pathForFlow = (value, type) => mapped(flow(value, type))
export const pathForReauthentication = (auth) => mapped(reauthentication(auth))
