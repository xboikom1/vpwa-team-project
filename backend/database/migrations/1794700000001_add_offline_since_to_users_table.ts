import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'users'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.timestamp('offline_since').nullable()
    })

    this.defer(async (db) => {
      await db.from(this.tableName).where('status', 'offline').update({ offline_since: new Date() })
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('offline_since')
    })
  }
}
