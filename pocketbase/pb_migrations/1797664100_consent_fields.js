/// <reference path="../pb_data/types.d.ts" />
// Optional consent fields on the built-in users collection. Additive only:
// existing rows keep empty values and the gate asks them on next sign-in.
migrate((app) => {
  const users = app.findCollectionByNameOrId('_pb_users_auth_');
  let changed = false;
  for (const field of [
    {
      autogeneratePattern: '',
      help: '',
      hidden: false,
      id: 'acctermsver0001',
      max: 32,
      min: 0,
      name: 'acceptedTermsVersion',
      pattern: '',
      presentable: false,
      primaryKey: false,
      required: false,
      system: false,
      type: 'text',
    },
    {
      help: '',
      hidden: false,
      id: 'acctermsat00001',
      max: '',
      min: '',
      name: 'acceptedTermsAt',
      presentable: false,
      required: false,
      system: false,
      type: 'date',
    },
    {
      help: '',
      hidden: false,
      id: 'ageconfirmed0001',
      name: 'ageConfirmed',
      presentable: false,
      required: false,
      system: false,
      type: 'bool',
    },
  ]) {
    if (!users.fields.getByName(field.name)) {
      users.fields.add(new Field(field));
      changed = true;
    }
  }
  if (changed) app.save(users);
}, (app) => {
  const users = app.findCollectionByNameOrId('_pb_users_auth_');
  let changed = false;
  for (const name of ['acceptedTermsVersion', 'acceptedTermsAt', 'ageConfirmed']) {
    const field = users.fields.getByName(name);
    if (!field) continue;
    users.fields.removeById(field.id);
    changed = true;
  }
  if (changed) app.save(users);
});
