-- CreateEnum
CREATE TYPE "LaunchFlag" AS ENUM ('BLOCK_NETWORK');

-- AlterTable
ALTER TABLE "LaunchConfiguration" ADD COLUMN     "flags" "LaunchFlag"[];
