<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('sms_messages', function(Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')
                ->constrained()
                ->cascadeOnDelete();
            $table->foreignUuid('account_id')
                ->nullable()
                ->constrained()
                ->nullOnDelete();
            $table->text('body');
            $table->string('body_hash', 64);
            $table->string('sender')->nullable();
            $table->string('currency', 3)->default('KES');
            $table->string('status');
            $table->string('processing_step')->nullable();
            $table->unsignedTinyInteger('processing_attempt')->nullable();
            $table->timestamp('processing_step_at')->nullable();
            $table->json('extraction')->nullable();
            $table->string('failure_reason')->nullable();
            $table->timestamp('confirmed_at')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'created_at']);
            $table->index(['user_id', 'body_hash']);
        });

        Schema::create('sms_items', function(Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('sms_id')
                ->constrained('sms_messages')
                ->cascadeOnDelete();
            // What the user chose, and what was suggested to them (by the AI or
            // a past correction), so a change can be learned from.
            $table->foreignUuid('category_id')
                ->nullable()
                ->constrained()
                ->nullOnDelete();
            $table->foreignUuid('suggested_category_id')
                ->nullable()
                ->constrained('categories')
                ->nullOnDelete();
            $table->string('category_source')->nullable();
            $table->foreignUuid('transaction_id')
                ->nullable()
                ->constrained()
                ->nullOnDelete();
            $table->string('type');
            $table->string('description');
            $table->string('counterparty')->nullable();
            $table->string('reference')->nullable()->index();
            $table->integer('amount');
            $table->timestamp('occurred_at')->nullable();
            $table->integer('position')->default(0);
            $table->timestamps();
        });

        Schema::create('category_corrections', function(Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')
                ->constrained()
                ->cascadeOnDelete();
            // The counterparty (or description) lowercased, with phone and
            // account numbers dropped, so "NAIVAS WESTLANDS 0712345678" and
            // "Naivas Westlands" are learned as one.
            $table->string('key');
            $table->string('counterparty');
            $table->foreignUuid('from_category_id')
                ->nullable()
                ->constrained('categories')
                ->nullOnDelete();
            $table->foreignUuid('to_category_id')
                ->constrained('categories')
                ->cascadeOnDelete();
            $table->timestamps();

            $table->index(['user_id', 'key']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('category_corrections');
        Schema::dropIfExists('sms_items');
        Schema::dropIfExists('sms_messages');
    }
};
