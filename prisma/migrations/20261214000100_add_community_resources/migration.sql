CREATE TABLE "CommunityResource" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "author" TEXT,
    "fileName" TEXT NOT NULL,
    "fileType" "FileFormat" NOT NULL DEFAULT 'PDF',
    "mimeType" TEXT NOT NULL DEFAULT 'application/pdf',
    "driveFileId" TEXT NOT NULL,
    "driveShareUrl" TEXT NOT NULL,
    "driveFolderPath" TEXT NOT NULL DEFAULT 'Google Drive/BraKet/Community Resources',
    "fileSize" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CommunityResource_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "CommunityResource_driveFileId_key" ON "CommunityResource"("driveFileId");
CREATE INDEX "CommunityResource_category_idx" ON "CommunityResource"("category");
CREATE INDEX "CommunityResource_title_idx" ON "CommunityResource"("title");
CREATE INDEX "CommunityResource_createdAt_idx" ON "CommunityResource"("createdAt");
