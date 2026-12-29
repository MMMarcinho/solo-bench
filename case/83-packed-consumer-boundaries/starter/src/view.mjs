import {format} from './core.mjs';
export function render(value) {
  return {text:format(value)};
}
