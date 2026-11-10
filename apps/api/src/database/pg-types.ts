import { types } from 'pg';

types.setTypeParser(types.builtins.DATE, (value: string) => value);
