import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class SetBonusMinimumStarters1789941600000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumn(
      'set_bonuses',
      new TableColumn({
        name: 'minimumStarterCount',
        type: 'tinyint',
        unsigned: true,
        isNullable: true,
      }),
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('set_bonuses', 'minimumStarterCount');
  }
}
