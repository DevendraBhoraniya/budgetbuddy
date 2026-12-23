/// <reference path="../pb_data/types.d.ts" />
// Consolidated initial schema for PocketBase 0.23+ (idempotent so it can run on databases migrated from 0.22).
migrate((app) => {
  const baseCollections = {
  "categories": {
    "id": "3nawl0gfyjg4f4y",
    "name": "categories",
    "type": "base",
    "system": false,
    "fields": [
      {
        "cascadeDelete": true,
        "collectionId": "_pb_users_auth_",
        "help": "",
        "hidden": false,
        "id": "mnqk0r1h",
        "maxSelect": 1,
        "minSelect": 0,
        "name": "userId",
        "presentable": false,
        "required": true,
        "system": false,
        "type": "relation"
      },
      {
        "autogeneratePattern": "",
        "help": "",
        "hidden": false,
        "id": "hj6dcg2l",
        "max": 0,
        "min": 0,
        "name": "name",
        "pattern": "",
        "presentable": false,
        "primaryKey": false,
        "required": true,
        "system": false,
        "type": "text"
      },
      {
        "help": "",
        "hidden": false,
        "id": "pu0oz6mh",
        "maxSelect": 1,
        "name": "type",
        "presentable": false,
        "required": true,
        "system": false,
        "type": "select",
        "values": [
          "income",
          "expense"
        ]
      },
      {
        "autogeneratePattern": "",
        "help": "",
        "hidden": false,
        "id": "vbpufsxu",
        "max": 0,
        "min": 0,
        "name": "color",
        "pattern": "",
        "presentable": false,
        "primaryKey": false,
        "required": true,
        "system": false,
        "type": "text"
      },
      {
        "help": "",
        "hidden": false,
        "id": "bt9pmmwu",
        "name": "isCustom",
        "presentable": false,
        "required": false,
        "system": false,
        "type": "bool"
      }
    ],
    "indexes": [],
    "listRule": null,
    "viewRule": null,
    "createRule": null,
    "updateRule": null,
    "deleteRule": null
  },
  "transactions": {
    "id": "c1ghudnnji4wauh",
    "name": "transactions",
    "type": "base",
    "system": false,
    "fields": [
      {
        "cascadeDelete": true,
        "collectionId": "_pb_users_auth_",
        "help": "",
        "hidden": false,
        "id": "fdjdszxe",
        "maxSelect": 1,
        "minSelect": 0,
        "name": "userId",
        "presentable": false,
        "required": true,
        "system": false,
        "type": "relation"
      },
      {
        "help": "",
        "hidden": false,
        "id": "m5v856eo",
        "maxSelect": 1,
        "name": "type",
        "presentable": false,
        "required": true,
        "system": false,
        "type": "select",
        "values": [
          "income",
          "expense"
        ]
      },
      {
        "help": "",
        "hidden": false,
        "id": "wfl97iup",
        "max": null,
        "min": null,
        "name": "amount",
        "onlyInt": false,
        "presentable": false,
        "required": true,
        "system": false,
        "type": "number"
      },
      {
        "autogeneratePattern": "",
        "help": "",
        "hidden": false,
        "id": "iukyhzuo",
        "max": 0,
        "min": 0,
        "name": "categoryId",
        "pattern": "",
        "presentable": false,
        "primaryKey": false,
        "required": true,
        "system": false,
        "type": "text"
      },
      {
        "autogeneratePattern": "",
        "help": "",
        "hidden": false,
        "id": "3re7jxm9",
        "max": 0,
        "min": 0,
        "name": "categoryName",
        "pattern": "",
        "presentable": false,
        "primaryKey": false,
        "required": true,
        "system": false,
        "type": "text"
      },
      {
        "help": "",
        "hidden": false,
        "id": "lr4rx5sr",
        "maxSelect": 1,
        "name": "currency",
        "presentable": false,
        "required": true,
        "system": false,
        "type": "select",
        "values": [
          "USD",
          "INR",
          "EUR",
          "GBP"
        ]
      },
      {
        "help": "",
        "hidden": false,
        "id": "go9rzdqm",
        "maxSelect": 1,
        "name": "paymentMethod",
        "presentable": false,
        "required": true,
        "system": false,
        "type": "select",
        "values": [
          "cash",
          "upi",
          "bank",
          "card"
        ]
      },
      {
        "autogeneratePattern": "",
        "help": "",
        "hidden": false,
        "id": "dw9z4mtv",
        "max": 0,
        "min": 0,
        "name": "note",
        "pattern": "",
        "presentable": false,
        "primaryKey": false,
        "required": true,
        "system": false,
        "type": "text"
      },
      {
        "help": "",
        "hidden": false,
        "id": "na1n8zat",
        "max": "",
        "min": "",
        "name": "date",
        "presentable": false,
        "required": true,
        "system": false,
        "type": "date"
      },
      {
        "help": "",
        "hidden": false,
        "id": "xmnjm5uu",
        "name": "isRecurring",
        "presentable": false,
        "required": false,
        "system": false,
        "type": "bool"
      },
      {
        "help": "",
        "hidden": false,
        "id": "eovggxje",
        "maxSelect": 1,
        "name": "recurrencePattern",
        "presentable": false,
        "required": true,
        "system": false,
        "type": "select",
        "values": [
          "none",
          "daily",
          "weekly",
          "monthly",
          "yearly"
        ]
      },
      {
        "help": "",
        "hidden": false,
        "id": "ap8pv1z1",
        "max": "",
        "min": "",
        "name": "recurrenceEndDate",
        "presentable": false,
        "required": false,
        "system": false,
        "type": "date"
      },
      {
        "help": "",
        "hidden": false,
        "id": "9hwicgnm",
        "max": null,
        "min": null,
        "name": "exchangeRate",
        "onlyInt": false,
        "presentable": false,
        "required": false,
        "system": false,
        "type": "number"
      },
      {
        "help": "",
        "hidden": false,
        "id": "ywapmwaj",
        "max": null,
        "min": null,
        "name": "convertedAmount",
        "onlyInt": false,
        "presentable": false,
        "required": false,
        "system": false,
        "type": "number"
      },
      {
        "help": "",
        "hidden": false,
        "id": "deletedAt_mxrwje1w1n7l",
        "max": "",
        "min": "",
        "name": "deletedAt",
        "presentable": false,
        "required": false,
        "system": false,
        "type": "date"
      },
      {
        "autogeneratePattern": "",
        "help": "",
        "hidden": false,
        "id": "parentTransactionId_mxrxr12ppv6f",
        "max": 0,
        "min": 0,
        "name": "parentTransactionId",
        "pattern": "",
        "presentable": false,
        "primaryKey": false,
        "required": false,
        "system": false,
        "type": "text"
      }
    ],
    "indexes": [],
    "listRule": null,
    "viewRule": null,
    "createRule": null,
    "updateRule": null,
    "deleteRule": null
  },
  "budgets": {
    "id": "fdmozws92x8s7xo",
    "name": "budgets",
    "type": "base",
    "system": false,
    "fields": [
      {
        "cascadeDelete": true,
        "collectionId": "_pb_users_auth_",
        "help": "",
        "hidden": false,
        "id": "ojhmqehx",
        "maxSelect": 1,
        "minSelect": 0,
        "name": "userId",
        "presentable": false,
        "required": true,
        "system": false,
        "type": "relation"
      },
      {
        "autogeneratePattern": "",
        "help": "",
        "hidden": false,
        "id": "zlynfu30",
        "max": 0,
        "min": 0,
        "name": "month",
        "pattern": "",
        "presentable": false,
        "primaryKey": false,
        "required": true,
        "system": false,
        "type": "text"
      },
      {
        "help": "",
        "hidden": false,
        "id": "icneld0u",
        "max": null,
        "min": null,
        "name": "totalLimit",
        "onlyInt": false,
        "presentable": false,
        "required": true,
        "system": false,
        "type": "number"
      },
      {
        "help": "",
        "hidden": false,
        "id": "npfycehp",
        "maxSelect": 1,
        "name": "currency",
        "presentable": false,
        "required": true,
        "system": false,
        "type": "select",
        "values": [
          "USD",
          "INR",
          "EUR",
          "GBP"
        ]
      },
      {
        "cascadeDelete": false,
        "collectionId": "3nawl0gfyjg4f4y",
        "help": "",
        "hidden": false,
        "id": "eeg8yoqe",
        "maxSelect": 1,
        "minSelect": 0,
        "name": "categoryId",
        "presentable": false,
        "required": false,
        "system": false,
        "type": "relation"
      },
      {
        "help": "",
        "hidden": false,
        "id": "lbwsadke",
        "max": null,
        "min": null,
        "name": "categoryLimit",
        "onlyInt": false,
        "presentable": false,
        "required": false,
        "system": false,
        "type": "number"
      },
      {
        "help": "",
        "hidden": false,
        "id": "kbrtnywp",
        "max": null,
        "min": null,
        "name": "alertThreshold",
        "onlyInt": false,
        "presentable": false,
        "required": true,
        "system": false,
        "type": "number"
      }
    ],
    "indexes": [],
    "listRule": null,
    "viewRule": null,
    "createRule": null,
    "updateRule": null,
    "deleteRule": null
  },
  "savings_goals": {
    "id": "ehhkodlle9qhsui",
    "name": "savings_goals",
    "type": "base",
    "system": false,
    "fields": [
      {
        "cascadeDelete": true,
        "collectionId": "_pb_users_auth_",
        "help": "",
        "hidden": false,
        "id": "zc8pdprp",
        "maxSelect": 1,
        "minSelect": 0,
        "name": "userId",
        "presentable": false,
        "required": true,
        "system": false,
        "type": "relation"
      },
      {
        "autogeneratePattern": "",
        "help": "",
        "hidden": false,
        "id": "3zrmluub",
        "max": 0,
        "min": 0,
        "name": "name",
        "pattern": "",
        "presentable": false,
        "primaryKey": false,
        "required": true,
        "system": false,
        "type": "text"
      },
      {
        "help": "",
        "hidden": false,
        "id": "v9etaet6",
        "max": null,
        "min": null,
        "name": "targetAmount",
        "onlyInt": false,
        "presentable": false,
        "required": true,
        "system": false,
        "type": "number"
      },
      {
        "help": "",
        "hidden": false,
        "id": "mtno5cil",
        "max": null,
        "min": null,
        "name": "currentAmount",
        "onlyInt": false,
        "presentable": false,
        "required": false,
        "system": false,
        "type": "number"
      },
      {
        "help": "",
        "hidden": false,
        "id": "runmf7ls",
        "max": "",
        "min": "",
        "name": "targetDate",
        "presentable": false,
        "required": true,
        "system": false,
        "type": "date"
      }
    ],
    "indexes": [],
    "listRule": null,
    "viewRule": null,
    "createRule": null,
    "updateRule": null,
    "deleteRule": null
  },
  "bill_reminders": {
    "id": "y84k290fz4bckqr",
    "name": "bill_reminders",
    "type": "base",
    "system": false,
    "fields": [
      {
        "cascadeDelete": true,
        "collectionId": "_pb_users_auth_",
        "help": "",
        "hidden": false,
        "id": "aaqbeqbj",
        "maxSelect": 1,
        "minSelect": 0,
        "name": "userId",
        "presentable": false,
        "required": true,
        "system": false,
        "type": "relation"
      },
      {
        "autogeneratePattern": "",
        "help": "",
        "hidden": false,
        "id": "3c1n95p2",
        "max": 0,
        "min": 0,
        "name": "name",
        "pattern": "",
        "presentable": false,
        "primaryKey": false,
        "required": true,
        "system": false,
        "type": "text"
      },
      {
        "help": "",
        "hidden": false,
        "id": "k6thadgd",
        "max": null,
        "min": null,
        "name": "amount",
        "onlyInt": false,
        "presentable": false,
        "required": true,
        "system": false,
        "type": "number"
      },
      {
        "help": "",
        "hidden": false,
        "id": "s01gnbgz",
        "maxSelect": 1,
        "name": "currency",
        "presentable": false,
        "required": true,
        "system": false,
        "type": "select",
        "values": [
          "USD",
          "INR",
          "EUR",
          "GBP"
        ]
      },
      {
        "help": "",
        "hidden": false,
        "id": "ct50t2gf",
        "name": "isPaid",
        "presentable": false,
        "required": false,
        "system": false,
        "type": "bool"
      },
      {
        "help": "",
        "hidden": false,
        "id": "c43od57s",
        "name": "repeatMonthly",
        "presentable": false,
        "required": false,
        "system": false,
        "type": "bool"
      },
      {
        "help": "",
        "hidden": false,
        "id": "dueDate_mxrwje1wdi4g",
        "max": "",
        "min": "",
        "name": "dueDate",
        "presentable": false,
        "required": true,
        "system": false,
        "type": "date"
      }
    ],
    "indexes": [],
    "listRule": null,
    "viewRule": null,
    "createRule": null,
    "updateRule": null,
    "deleteRule": null
  }
};

  for (const data of Object.values(baseCollections)) {
    try {
      app.findCollectionByNameOrId(data.name);
    } catch {
      app.save(new Collection(data));
    }
  }

  const users = app.findCollectionByNameOrId('_pb_users_auth_');
  let changed = false;
  for (const field of [
  {
    "autogeneratePattern": "",
    "help": "",
    "hidden": false,
    "id": "users_name",
    "max": 0,
    "min": 0,
    "name": "name",
    "pattern": "",
    "presentable": false,
    "primaryKey": false,
    "required": true,
    "system": false,
    "type": "text"
  },
  {
    "help": "",
    "hidden": false,
    "id": "users_avatar",
    "maxSelect": 1,
    "maxSize": 5242880,
    "mimeTypes": [
      "image/jpeg",
      "image/png",
      "image/svg+xml",
      "image/gif",
      "image/webp"
    ],
    "name": "avatar",
    "presentable": false,
    "protected": false,
    "required": false,
    "system": false,
    "thumbs": [],
    "type": "file"
  },
  {
    "help": "",
    "hidden": false,
    "id": "role_mxrwix56ufyr",
    "maxSelect": 1,
    "name": "role",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "select",
    "values": [
      "user",
      "admin"
    ]
  },
  {
    "help": "",
    "hidden": false,
    "id": "currency_mxrwix56vh23",
    "maxSelect": 1,
    "name": "currency",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "select",
    "values": [
      "USD",
      "INR",
      "EUR",
      "GBP"
    ]
  },
  {
    "help": "",
    "hidden": false,
    "id": "isActive_mxrwix56tnv2",
    "name": "isActive",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "bool"
  }
]) {
    try {
      users.fields.getByName(field.name);
    } catch {
      users.fields.add(new Field(field));
      changed = true;
    }
  }
  if (changed) app.save(users);
}, (app) => {
  // No-op rollback: existing databases migrated from 0.22 already own these collections.
});
