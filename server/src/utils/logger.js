import { getTraceContext } from './traceContext.js';

const write = (level, message, context = {}) => {
  const safeContext = typeof context === 'string' ? { stack: context } : (context || {});
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message: typeof message === 'string' ? message : 'Application event',
    ...getTraceContext(),
    ...safeContext
  };
  const output = JSON.stringify(entry);
  if (level === 'ERROR') console.error(output);
  else if (level === 'WARN') console.warn(output);
  else console.log(output);
};

const logger = {
  info: (message, context) => write('INFO', message, context),
  warn: (message, context) => write('WARN', message, context),
  error: (message, context) => write('ERROR', message, context)
};

export default logger;
