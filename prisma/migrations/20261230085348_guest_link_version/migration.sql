/*
  Warnings:

  - You are about to drop the column `tokenHash` on the `GuestLink` table. All the data in the column will be lost.

*/
-- DropIndex
DROP INDEX "GuestLink_tokenHash_key";

-- AlterTable
ALTER TABLE "GuestLink" DROP COLUMN "tokenHash",
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1;
